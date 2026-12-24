/// <reference lib="dom" />
/** In-place update of mounted SVG from its old markup to its new markup. */

import { unescapeXML } from "../render-svg-format.js";

/** The part of a token after its last attribute value, up to the end of the tag. */
const tagEnd = (part: string): string => part.slice(0, part.indexOf(">") + 1);
const textOf = (part: string): string => part.slice(part.indexOf(">") + 1);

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
  const changed: { index: number; old: string[]; parts: string[] }[] = [];
  let elementCount = 0;
  for (let i = 1; i < to.length; i++) {
    const opens = !to[i]!.startsWith("/");
    if (from[i] !== to[i]) {
      if (!opens) return false;
      // `tag a="1" b="2">text`: the values are at the odd places, and the text is in the last part.
      const old = from[i]!.split('"');
      const parts = to[i]!.split('"');
      const last = parts.length - 1;
      if (old.length !== parts.length || tagEnd(old[last]!) !== tagEnd(parts[last]!)) return false;
      for (let k = 0; k < last; k += 2) if (old[k] !== parts[k]) return false;
      // Text that is not the only child of its element is not a text write.
      const textChanged = textOf(old[last]!) !== textOf(parts[last]!);
      if (textChanged && to[i + 1]?.startsWith("/") !== true) return false;
      changed.push({ index: elementCount, old, parts });
    }
    if (opens) elementCount++;
  }
  const elements = roots.flatMap((root) => [root, ...root.querySelectorAll("*")]);
  if (elements.length !== elementCount) return false;
  for (const { index, old, parts } of changed) {
    const el = elements[index]!;
    const last = parts.length - 1;
    for (let k = 1; k < last; k += 2) {
      if (old[k] === parts[k]) continue;
      const before = parts[k - 1]!;
      el.setAttribute(before.slice(before.lastIndexOf(" ") + 1, -1), unescapeXML(parts[k]!));
    }
    const text = textOf(parts[last]!);
    if (text !== textOf(old[last]!)) el.textContent = unescapeXML(text);
  }
  return true;
}
