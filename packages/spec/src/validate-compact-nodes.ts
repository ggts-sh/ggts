/**
 * Node-table opcodes and metadata queries for the compiled `$defs` table
 * (`generated/plot-spec-validator.ts`).
 *
 * Shared by `validate-compact-errors.ts` and `validate-map-*.ts`.
 */
import { NODES, UNION_TAG_NODE_IDS } from "./generated/plot-spec-validator.js";
import type { UnionMemberInfo } from "./validate-schema-walk.js";

export type CompactNode = readonly [number, ...unknown[]];

export const NODE_NULL = 1;
export const NODE_BOOLEAN = 2;
export const NODE_STRING = 3;
export const NODE_NUMBER = 4;
export const NODE_INTEGER = 5;
export const NODE_CONST = 6;
export const NODE_STRING_ENUM = 7;
export const NODE_ARRAY = 8;
export const NODE_ANY_OF = 10;
export const NODE_DISCRIMINATED = 11;
export const NODE_ALL_OF = 12;
export const NODE_NOT = 13;
export const NODE_OBJECT = 14;

export const ADDL_CLOSED = -2;

export function resolveNodeId(id: number): number {
  let cur = id;
  let entry = NODES[cur];
  while (typeof entry === "number") {
    cur = entry;
    entry = NODES[cur];
  }
  return cur;
}

function nodeAt(id: number): CompactNode {
  return NODES[resolveNodeId(id)] as CompactNode;
}

function unionTagNameForNode(resolvedId: number): string | null {
  if (resolvedId === UNION_TAG_NODE_IDS.FieldRef) return "FieldRef";
  if (resolvedId === UNION_TAG_NODE_IDS.DataValues) return "DataValues";
  if (resolvedId === UNION_TAG_NODE_IDS.DataColumns) return "DataColumns";
  if (resolvedId === UNION_TAG_NODE_IDS.DataName) return "DataName";
  return null;
}

function collectUnionMembers(rawId: number, seen: Set<number>): UnionMemberInfo {
  const resolvedRoot = resolveNodeId(rawId);
  if (seen.has(resolvedRoot)) return { refs: [], consts: [], allConst: false };
  seen.add(resolvedRoot);
  const node = NODES[resolvedRoot] as CompactNode;
  if (node[0] === NODE_STRING_ENUM) {
    return { refs: [], consts: (node[1] as string).split("|"), allConst: true };
  }
  if (node[0] === NODE_DISCRIMINATED) {
    const discMap = node[2] as Record<string, readonly number[]>;
    return { refs: [], consts: Object.keys(discMap), allConst: true };
  }
  if (node[0] !== NODE_ANY_OF) return { refs: [], consts: [], allConst: false };
  const branches = node[1] as readonly number[];
  const info: UnionMemberInfo = { refs: [], consts: [], allConst: branches.length > 0 };
  for (const branchId of branches) {
    const resolved = resolveNodeId(branchId);
    const tag = unionTagNameForNode(resolved);
    if (tag !== null) info.refs.push(tag);
    const branch = NODES[resolved] as CompactNode;
    if (branch[0] === NODE_CONST) {
      const val = branch[1];
      if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
        info.consts.push(String(val));
      } else {
        info.allConst = false;
      }
    } else if (branch[0] === NODE_STRING_ENUM) {
      info.consts.push(...(branch[1] as string).split("|"));
    } else if (branch[0] === NODE_ANY_OF) {
      const nested = collectUnionMembers(resolved, seen);
      info.refs.push(...nested.refs);
      info.consts.push(...nested.consts);
      if (!nested.allConst || nested.consts.length === 0) info.allConst = false;
    } else {
      info.allConst = false;
    }
  }
  return info;
}

export function compactUnionMembers(rawId: number): UnionMemberInfo {
  return collectUnionMembers(rawId, new Set<number>());
}

export function compactAdditionalPropertiesIsClosed(nodeId: number): boolean {
  const node = nodeAt(nodeId);
  if (node[0] !== NODE_OBJECT) return true;
  // add === -2 (false) or -1 (absent) is closed; add >= 0 is a value schema.
  return (node[3] as number) < 0;
}

export function compactObjectPropertyNames(nodeId: number): string[] {
  const node = nodeAt(nodeId);
  if (node[0] !== NODE_OBJECT) return [];
  return Object.keys(node[1] as Record<string, number>);
}

export function compactNumberBounds(nodeId: number): string[] {
  const node = nodeAt(nodeId);
  if ((node[0] !== NODE_NUMBER && node[0] !== NODE_INTEGER) || node.length === 1) return [];
  const bounds: string[] = [];
  if (typeof node[1] === "number") bounds.push(`>= ${node[1]}`);
  if (typeof node[3] === "number") bounds.push(`> ${node[3]}`);
  if (typeof node[2] === "number") bounds.push(`<= ${node[2]}`);
  if (typeof node[4] === "number") bounds.push(`< ${node[4]}`);
  return bounds;
}
