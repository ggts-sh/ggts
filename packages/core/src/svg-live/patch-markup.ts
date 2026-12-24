/// <reference lib="dom" />
/** In-place update of mounted SVG from its old markup to its new markup. */

import { unescapeXML } from "../render-svg-format.js";

const ATTR = /([^\s="]+)="([^"]*)"/g;

/** Tag and attribute names of one `tag a="…">text` token, without the values. */
function tokenShape(token: string): string {
  return token.replaceAll(ATTR, "$1").replace(/>.*/s, ">");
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
  const changed: { index: number; token: number }[] = [];
  let elementCount = 0;
  for (let i = 1; i < to.length; i++) {
    const a = from[i]!;
    const b = to[i]!;
    const opens = !b.startsWith("/");
    if (a !== b) {
      // Text that is not the only child of its element is not a text write.
      const textChanged = a.slice(a.indexOf(">")) !== b.slice(b.indexOf(">"));
      if (!opens || tokenShape(a) !== tokenShape(b)) return false;
      if (textChanged && to[i + 1]?.startsWith("/") !== true) return false;
      changed.push({ index: elementCount, token: i });
    }
    if (opens) elementCount++;
  }
  const elements = roots.flatMap((root) => [root, ...root.querySelectorAll("*")]);
  if (elements.length !== elementCount) return false;
  for (const { index, token } of changed) {
    const el = elements[index]!;
    const a = from[token]!;
    const b = to[token]!;
    const old = [...a.matchAll(ATTR)];
    [...b.matchAll(ATTR)].forEach(([, name, value], i) => {
      if (value !== old[i]![2]) el.setAttribute(name!, unescapeXML(value!));
    });
    const text = b.slice(b.indexOf(">") + 1);
    if (text !== a.slice(a.indexOf(">") + 1)) el.textContent = unescapeXML(text);
  }
  return true;
}
