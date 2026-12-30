/** Small helpers over the oxc syntax tree of an emitted module. */
import { parseSync } from "oxc-parser";

export interface AstNode {
  readonly type: string;
  readonly start: number;
  readonly end: number;
  readonly [key: string]: unknown;
}

export interface Edit {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

export interface ParsedModule {
  readonly program: AstNode;
  readonly comments: readonly { start: number; end: number; type: string; value: string }[];
}

export function isNode(value: unknown): value is AstNode {
  return typeof value === "object" && value !== null && "type" in value && "start" in value;
}

export function parseModule(path: string, source: string): ParsedModule {
  const result = parseSync(path, source, { preserveParens: false });
  if (result.errors.length > 0) {
    throw new Error(`${path}: ${result.errors.map((error) => error.message).join("; ")}`);
  }
  return {
    program: result.program as unknown as AstNode,
    comments: result.comments,
  };
}

/** Visit every node, parents first. `ancestors` ends with the direct parent. */
export function walk(
  node: AstNode,
  visit: (node: AstNode, ancestors: readonly AstNode[]) => void,
  ancestors: readonly AstNode[] = [],
): void {
  visit(node, ancestors);
  const next = [...ancestors, node];
  for (const value of Object.values(node)) {
    for (const child of Array.isArray(value) ? value : [value]) {
      if (isNode(child)) walk(child, visit, next);
    }
  }
}

/** Apply edits that do not overlap. */
export function applyEdits(path: string, source: string, edits: readonly Edit[]): string {
  let output = "";
  let position = 0;
  for (const edit of edits.toSorted((a, b) => a.start - b.start || a.end - b.end)) {
    if (edit.start < position) {
      throw new Error(`${path}: overlapping edits at offset ${String(edit.start)}`);
    }
    output += source.slice(position, edit.start) + edit.text;
    position = edit.end;
  }
  return output + source.slice(position);
}

/** The static name of a property key, or undefined for a computed key. */
export function keyName(property: AstNode): string | undefined {
  const { key } = property;
  if (property["computed"] === true || !isNode(key)) return undefined;
  if (key.type === "Identifier") return key["name"] as string;
  return stringValue(key);
}

/** The value of a string literal. */
export function stringValue(node: unknown): string | undefined {
  return isNode(node) && node.type === "Literal" && typeof node["value"] === "string"
    ? node["value"]
    : undefined;
}
