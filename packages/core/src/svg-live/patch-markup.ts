/// <reference lib="dom" />
/** In-place update of mounted SVG from its old markup to its new markup. */

const ATTR = /([^\s="]+)="([^"]*)"/g;

/** Reverses `escapeXML`. */
function unescapeXML(s: string): string {
  return s
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<")
    .replaceAll("&amp;", "&");
}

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
  const changed: { index: number; token: number }[] = [];
  let count = 0;
  for (let i = 1; i < to.length; i++) {
    const a = from[i]!;
    const b = to[i]!;
    const opens = !b.startsWith("/");
    if (a !== b) {
      // Text that is not the only child of its element is not a text write.
      const textMoved = a.slice(a.indexOf(">")) !== b.slice(b.indexOf(">"));
      if (!opens || tokenShape(a) !== tokenShape(b)) return false;
      if (textMoved && to[i + 1]?.startsWith("/") !== true) return false;
      changed.push({ index: count, token: i });
    }
    if (opens) count++;
  }
  const elements = roots.flatMap((root) => [root, ...root.querySelectorAll("*")]);
  if (elements.length !== count) return false;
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
