/// <reference lib="dom" />
/** In-place update of mounted SVG from its old markup to its new markup. */

import { unescapeXML } from "../render-svg-format.js";

/** The part of a token after its last attribute value, up to the end of the tag. */
const tagEnd = (part: string): string => part.slice(0, part.indexOf(">") + 1);
const textOf = (part: string): string => part.slice(part.indexOf(">") + 1);

const attributeName = (before: string): string => before.slice(before.lastIndexOf(" ") + 1, -1);

interface TagChange {
  old: string[];
  parts: string[];
}

/** Compare `tag a="1" b="2">text` tokens. Undefined when the tag or the attribute names differ. */
function tagChange(from: string, to: string): TagChange | undefined {
  // The values are at the odd places, and the text is in the last part.
  const old = from.split('"');
  const parts = to.split('"');
  const last = parts.length - 1;
  if (old.length !== parts.length || tagEnd(old[last]!) !== tagEnd(parts[last]!)) return undefined;
  for (let k = 0; k < last; k += 2) if (old[k] !== parts[k]) return undefined;
  return { old, parts };
}

function writeAttributes(el: Element, { old, parts }: TagChange): void {
  for (let k = 1; k < parts.length - 1; k += 2) {
    if (old[k] === parts[k]) continue;
    el.setAttribute(attributeName(parts[k - 1]!), unescapeXML(parts[k]!));
  }
}

/**
 * Write only the attributes and the text that differ between `prev` and `next`.
 * `roots` must be the elements that `prev` describes. Returns false, with no
 * write, when the elements or the attribute names differ.
 */
export function patchMarkup(roots: readonly Element[], prev: string, next: string): boolean {
  const from = prev.split("<");
  const to = next.split("<");
  if (from.length !== to.length) return false;
  // The HTML parser changes these two characters, and a DOM write does not.
  if (next.includes("\r") || next.includes("\0")) return false;
  const changed: { index: number; change: TagChange }[] = [];
  let elementCount = 0;
  for (let i = 1; i < to.length; i++) {
    const opens = !to[i]!.startsWith("/");
    if (from[i] !== to[i]) {
      if (!opens) return false;
      const change = tagChange(from[i]!, to[i]!);
      if (change === undefined) return false;
      // Text that is not the only child of its element is not a text write.
      const textChanged = textOf(change.old.at(-1)!) !== textOf(change.parts.at(-1)!);
      if (textChanged && to[i + 1]?.startsWith("/") !== true) return false;
      changed.push({ index: elementCount, change });
    }
    if (opens) elementCount++;
  }
  const elements = roots.flatMap((root) => [root, ...root.querySelectorAll("*")]);
  if (elements.length !== elementCount) return false;
  for (const { index, change } of changed) {
    const el = elements[index]!;
    writeAttributes(el, change);
    const text = textOf(change.parts.at(-1)!);
    if (text !== textOf(change.old.at(-1)!)) el.textContent = unescapeXML(text);
  }
  return true;
}

/** The markup of each root element. Attribute values and texts have no raw `<` or `>`. */
function splitElements(markup: string): string[] {
  const elements: string[] = [];
  let depth = 0;
  let start = 0;
  for (let end = markup.indexOf(">"); end !== -1; end = markup.indexOf(">", end + 1)) {
    if (markup[markup.lastIndexOf("<", end) + 1] === "/") depth--;
    else if (markup[end - 1] !== "/") depth++;
    if (depth > 0) continue;
    elements.push(markup.slice(start, end + 1));
    start = end + 1;
  }
  return elements;
}

/** Match the HTML parser's handling of carriage returns and null bytes. */
function normalizeHtmlText(text: string): string {
  if (!text.includes("\r") && !text.includes("\0")) return text;
  return text.replaceAll(/\r\n?/g, "\n").replaceAll("\0", "\uFFFD");
}

const SVG_NS = "http://www.w3.org/2000/svg";
const XMLNS_NS = "http://www.w3.org/2000/xmlns/";

/**
 * Create SVG DOM nodes from ggts-emitted SVG markup without the HTML parser
 * (safe under Trusted Types CSP). Assumes the restricted SVG emitter subset:
 * SVG-namespace elements only, double-quoted space-separated attributes, text
 * only before child elements or closing tags, and `&quot;`/`&gt;`/`&lt;`/`&amp;`
 * entities. Sets `xmlns` in the XMLNS namespace and matches HTML-parser `\r`/`\0`
 * normalization.
 */
export function createElements(markup: string): DocumentFragment {
  const root = document.createDocumentFragment();
  let parent: ParentNode = root;
  for (const token of markup.split("<").slice(1)) {
    if (token.startsWith("/")) {
      parent = parent.parentNode as ParentNode;
      continue;
    }
    const parts = token.split('"');
    const last = parts.at(-1)!;
    const name = /^[^\s/>]+/.exec(token)![0];
    const el = document.createElementNS(SVG_NS, name);
    for (let k = 1; k < parts.length; k += 2) {
      const attrName = attributeName(parts[k - 1]!);
      const attrVal = normalizeHtmlText(unescapeXML(parts[k]!));
      if (attrName === "xmlns") el.setAttributeNS(XMLNS_NS, "xmlns", attrVal);
      else el.setAttribute(attrName, attrVal);
    }
    const text = textOf(last);
    if (text !== "") el.textContent = normalizeHtmlText(unescapeXML(text));
    parent.append(el);
    if (!tagEnd(last).endsWith("/>")) parent = el;
  }
  return root;
}

function updateElement(el: Element, prev: string, next: string): void {
  if (prev === next || patchMarkup([el], prev, next)) return;
  const from = prev.indexOf(">") + 1;
  const to = next.indexOf(">") + 1;
  const change = tagChange(prev.slice(1, from), next.slice(1, to));
  // Only an element with nothing but elements inside can keep a part of its content.
  if (change === undefined || prev[from] !== "<" || next[to] !== "<") {
    el.replaceWith(createElements(next));
    return;
  }
  writeAttributes(el, change);
  updateMarkup(el, prev.slice(from, prev.lastIndexOf("<")), next.slice(to, next.lastIndexOf("<")));
}

/**
 * Update the content of `host` from the SVG markup `prev` to `next`. An
 * element that both have stays, and keeps its text layout.
 */
export function updateMarkup(host: Element, prev: string, next: string): void {
  if (prev === next) return;
  const from = splitElements(prev);
  const to = splitElements(next);
  const elements = Array.from(host.children);
  for (const [i, el] of elements.entries()) {
    if (to[i] === undefined) el.remove();
    else updateElement(el, from[i]!, to[i]);
  }
  if (to.length > from.length) host.append(createElements(to.slice(from.length).join("")));
}
