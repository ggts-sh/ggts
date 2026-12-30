/**
 * Replace the text of coded errors, warnings, and diagnostics by a link to the
 * errors page. The values that the text shows stay, so no data is lost:
 *
 *   new PipelineError("unknown-field", path, `Field "${field}" is missing.`)
 *   new PipelineError("unknown-field", path, `https://ggts.sh/guide/errors#unknown-field ${field}`)
 *
 * These texts stay complete:
 *  - text that takes less space than its link;
 *  - registration errors: they name the function to call, and only a production
 *    bundle can lose a registration that development had;
 *  - errors without a code, because the errors page has no entry for them;
 *  - advice (`chosen` / `howToOverride`), which tells what the pipeline chose.
 */
import { type AstNode, type Edit, isNode, keyName, stringValue, walk } from "./ast";

type MessageKind = "error" | "warning";

/** The errors-page anchor of a code. It throws when the page has no entry. */
export type AnchorOf = (code: string, kind: MessageKind) => string;

const ERRORS_PAGE = "https://ggts.sh/guide/errors";
/** Error class to the index of its text argument. The code is the first argument. */
const CODED_ERRORS: ReadonlyMap<string, number> = new Map([
  ["PipelineError", 2],
  ["ScaleConfigError", 1],
]);
const REGISTRATION_TEXT = "not registered in this build";
const TEXT_KEYS: ReadonlySet<string> = new Set(["message", "problem", "cause"]);

const isText = (node: AstNode): boolean =>
  stringValue(node) !== undefined ||
  node.type === "TemplateLiteral" ||
  (node.type === "BinaryExpression" && node["operator"] === "+") ||
  (node.type === "ConditionalExpression" &&
    isText(node["consequent"] as AstNode) &&
    isText(node["alternate"] as AstNode));

/**
 * Template source that shows the values of a text expression, in order. The first
 * value has `separator` before it, and each other value has "; ". A conditional
 * part shows its values only when the full text does.
 */
function shownValues(node: AstNode, source: string, separator: string): string {
  let shown = "";
  const add = (part: AstNode): void => {
    const before = shown === "" ? separator : "; ";
    if (stringValue(part) !== undefined) return;
    if (part.type === "TemplateLiteral") {
      for (const value of part["expressions"] as AstNode[]) add(value);
    } else if (part.type === "BinaryExpression" && part["operator"] === "+") {
      add(part["left"] as AstNode);
      add(part["right"] as AstNode);
    } else if (part.type === "ConditionalExpression" && isText(part)) {
      const [yes, no] = [part["consequent"], part["alternate"]].map((branch) =>
        shownValues(branch as AstNode, source, before),
      );
      if (yes === "" && no === "") return;
      const test = part["test"] as AstNode;
      shown += `\${${source.slice(test.start, test.end)} ? \`${yes!}\` : \`${no!}\`}`;
    } else {
      shown += `${before}\${${source.slice(part.start, part.end)}}`;
    }
  };
  add(node);
  return shown;
}

function shortText(text: AstNode, link: string, source: string): string {
  const short = link + shownValues(text, source, " ");
  return short.includes("${") ? `\`${short}\`` : JSON.stringify(short);
}

/** The text constants of the module with this name. */
function textConstants(name: string, constants: ReadonlyMap<string, AstNode[]>): AstNode[] {
  return (constants.get(name) ?? []).filter((init) => isText(init));
}

const propertyOf = (object: AstNode, name: string): AstNode | undefined =>
  (object["properties"] as AstNode[]).find(
    (property) => property.type === "Property" && keyName(property) === name,
  );

export function shortMessageEdits(program: AstNode, source: string, anchorOf: AnchorOf): Edit[] {
  const constants = new Map<string, AstNode[]>();
  /** Function nodes, so that a constant is matched only inside its own function. */
  const scopeOf = new Map<AstNode, AstNode | undefined>();
  walk(program, (node, ancestors) => {
    if (node.type !== "VariableDeclarator" || !isNode(node["id"]) || !isNode(node["init"])) return;
    if (ancestors.at(-1)?.["kind"] !== "const" || node["id"].type !== "Identifier") return;
    const name = node["id"]["name"] as string;
    constants.set(name, [...(constants.get(name) ?? []), node["init"]]);
    scopeOf.set(node["init"], functionOf(ancestors));
  });

  const edits = new Map<number, Edit>();
  const shorten = (text: unknown, link: string, ancestors: readonly AstNode[]): void => {
    if (!isNode(text)) return;
    let target = text;
    if (text.type === "Identifier" && !link.includes("${")) {
      const scope = functionOf(ancestors);
      const found = textConstants(text["name"] as string, constants).filter(
        (init) => scopeOf.get(init) === scope,
      );
      if (found.length !== 1) return;
      target = found[0]!;
    }
    if (!isText(target) || edits.has(target.start)) return;
    if (source.slice(target.start, target.end).includes(REGISTRATION_TEXT)) return;
    const short = shortText(target, link, source);
    if (short.length >= target.end - target.start) return;
    edits.set(target.start, { start: target.start, end: target.end, text: short });
  };
  const linkTo = (code: AstNode, kind: MessageKind): string | undefined => {
    const literal = stringValue(code);
    if (literal !== undefined) return `${ERRORS_PAGE}#${anchorOf(literal, kind)}`;
    return code.type === "Identifier" ? `${ERRORS_PAGE}#\${${code["name"] as string}}` : undefined;
  };

  walk(program, (node, ancestors) => {
    if (node.type === "NewExpression" && isNode(node["callee"])) {
      const index = CODED_ERRORS.get(node["callee"]["name"] as string);
      const args = node["arguments"] as AstNode[];
      const link = index === undefined ? undefined : linkTo(args[0]!, "error");
      if (link !== undefined) shorten(args[index!], link, ancestors);
      return;
    }
    if (node.type !== "ObjectExpression") return;
    const code = propertyOf(node, "code")?.["value"];
    const severity = stringValue(propertyOf(node, "severity")?.["value"]);
    if (!isNode(code) || severity === "advisory" || propertyOf(node, "chosen") !== undefined)
      return;
    const texts = [...TEXT_KEYS]
      .map((key) => propertyOf(node, key)?.["value"])
      .filter((value) => isNode(value));
    if (texts.length === 0) return;
    const link = linkTo(code, severity === "error" ? "error" : "warning");
    if (link === undefined) return;
    for (const text of texts) shorten(text, link, ancestors);
    const fixes = propertyOf(node, "fixes");
    if (fixes === undefined) return;
    walk(fixes, (inner) => {
      if (inner.type === "Property" && keyName(inner) === "description") {
        shorten(inner["value"], link, ancestors);
      }
    });
  });
  return [...edits.values()];
}

function functionOf(ancestors: readonly AstNode[]): AstNode | undefined {
  return ancestors.findLast((node) => node.type.includes("Function"));
}
