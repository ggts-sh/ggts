/**
 * Draws the marks of one batch into the group of Batch.svelte, and hosts the
 * shared SVG Trusted Types helper (`trusted`) and `<defs>` paint sync
 * (`syncPaintDefs`) used by SceneView.svelte and ChromeSlice.svelte.
 *
 * The first draw is one text, the same on the server and in the browser. After that, the
 * attachment `draw` keeps the element of each mark, changes only the attributes that differ, and
 * paints the focused marks last. All inputs arrive as LIVE getters — never prop snapshots — so
 * the attachment runs again when the host's props change.
 */
import type { BatchInteractionMask } from "@ggts-sh/core/internal";
import type { GeometryBatch, ThemeTokens } from "@ggts-sh/core";
import { reorderFocusItems, type FocusReorderItem } from "@ggts-sh/core/dom";
import { createElements } from "@ggts-sh/core/svg-live";

import {
  type Attributes,
  elementsText,
  focusAttributes,
  type MarkElement,
  markElements,
} from "./mark-elements.js";

const SVG_NS = "http://www.w3.org/2000/svg";

export type BatchPresentationDeps = {
  batch: () => GeometryBatch;
  theme: () => ThemeTokens;
  focusMask: () => BatchInteractionMask | null;
  idScope?: () => string;
};

export type BatchPresentation = {
  /** The marks of the first draw. This value never changes. */
  readonly firstMarks: string;
  /** Attachment of the mark group. */
  draw(group: Element): void;
};

interface Drawn extends FocusReorderItem {
  mark: MarkElement;
  focus: Attributes;
  element: Element;
  /** Focused, thus painted after the marks without focus. */
  raised: boolean;
}

interface HtmlPolicy {
  createHTML(html: string): string;
}
let policy: HtmlPolicy | undefined;

/** Pages that enforce Trusted Types accept only HTML from a policy, as Svelte makes for templates. */
export function trusted(html: string): string {
  const { trustedTypes } = globalThis as {
    trustedTypes?: { createPolicy(name: string, rules: HtmlPolicy): HtmlPolicy };
  };
  if (trustedTypes === undefined) return html;
  try {
    policy ??= trustedTypes.createPolicy("ggts-svelte", { createHTML: (text) => text });
    return policy.createHTML(html);
  } catch {
    // The page allows no policy with this name. Then the caller creates each element.
    return "";
  }
}

function writeAttributes(element: Element, next: Attributes, previous: Attributes): void {
  for (const name in next) {
    const value = next[name];
    const old = previous[name];
    if (value === old) continue;
    if (value === undefined) element.removeAttribute(name);
    // The previous value is a text when it comes from the page.
    else if (String(value) !== old) element.setAttribute(name, String(value));
  }
  for (const name in previous) if (!(name in next)) element.removeAttribute(name);
}

/** True when the element of `a` comes before the element of `b` in the order of the data. */
const isBefore = (a: MarkElement, b: MarkElement): boolean =>
  a.index < b.index || (a.index === b.index && a.tag < b.tag);

const defsMarkup = new WeakMap<Element, string>();

/** Sync non-clipPath children of `<defs>` (gradients + glow filters) without innerHTML. */
export function syncPaintDefs(defs: Element, markup: string, initialMarkup: string): void {
  const known = defsMarkup.get(defs);
  if (known === markup) return;
  const nonClips = Array.from(defs.children).filter((child) => child.tagName !== "clipPath");
  if (known === undefined && initialMarkup === markup) {
    const expected = markup === "" ? [] : Array.from(createElements(markup).children);
    if (
      nonClips.length === expected.length &&
      nonClips.every((node, i) => node.isEqualNode(expected[i]!))
    ) {
      defsMarkup.set(defs, markup);
      return;
    }
  }
  for (const child of nonClips) child.remove();
  if (markup !== "") defs.append(createElements(markup));
  defsMarkup.set(defs, markup);
}

export function createBatchPresentation(deps: BatchPresentationDeps): BatchPresentation {
  const theme = $derived(deps.theme());
  const idScope = $derived(deps.idScope?.() ?? "");
  const marks = $derived(markElements(deps.batch(), theme, idScope));
  const focusMask = $derived(deps.focusMask());

  function firstDraw() {
    const mask = focusMask;
    const order =
      mask === null
        ? marks
        : [
            ...marks.filter(({ index }) => !mask.isFocused(index)),
            ...marks.filter(({ index }) => mask.isFocused(index)),
          ];
    return { order, mask, theme };
  }
  /** The marks as the first text shows them; null after the first run of `draw`. */
  let first: ReturnType<typeof firstDraw> | null = firstDraw();
  const firstMarks = trusted(elementsText(first.order, first.mask, first.theme));

  /** The elements in the order of the data. */
  let drawn: Drawn[] = [];

  /** Takes over the elements of the first draw. */
  function adopt(group: Element, shown: ReturnType<typeof firstDraw>): Drawn[] {
    const { order, mask } = shown;
    const elements = Array.from(group.children);
    if (
      elements.length !== order.length ||
      order.some(({ tag }, i) => tag !== elements[i]!.tagName)
    ) {
      group.replaceChildren();
      return [];
    }
    // Svelte keeps HTML from the server that differs, so read the values that it really has.
    const fromServer = group.firstChild?.nodeType === Node.COMMENT_NODE;
    return order
      .map((mark, i) => {
        const element = elements[i]!;
        const raised = mask?.isFocused(mark.index) === true;
        if (!fromServer)
          return { mark, focus: focusAttributes(mark, mask, shown.theme), element, raised };
        const {
          opacity,
          "data-gg-focused": focused,
          ...attributes
        } = Object.fromEntries(Array.from(element.attributes, ({ name, value }) => [name, value]));
        const text = element.textContent;
        const focus = { opacity, "data-gg-focused": focused };
        return { mark: { ...mark, attributes, text }, focus, element, raised };
      })
      .toSorted((a, b) => (isBefore(a.mark, b.mark) ? -1 : 1));
  }

  function draw(group: Element): void {
    const next = marks;
    const mask = focusMask;
    const previous = first === null ? drawn : adopt(group, first);
    first = null;
    const moved = new Set<Drawn>();
    let old = 0;
    drawn = next.map((mark) => {
      while (old < previous.length && isBefore(previous[old]!.mark, mark))
        previous[old++]!.element.remove();
      const same = previous[old];
      const kept = same !== undefined && !isBefore(mark, same.mark) ? previous[old++]! : undefined;
      const focus = focusAttributes(mark, mask, theme);
      const raised = mask?.isFocused(mark.index) === true;
      const element = kept?.element ?? document.createElementNS(SVG_NS, mark.tag);
      if (kept?.mark !== mark) {
        writeAttributes(element, mark.attributes, kept?.mark.attributes ?? {});
        if (mark.text !== undefined && mark.text !== kept?.mark.text)
          element.textContent = mark.text;
      }
      writeAttributes(element, focus, kept?.focus ?? {});
      const item = { mark, focus, element, raised };
      if (kept?.raised !== raised) moved.add(item);
      return item;
    });
    for (; old < previous.length; old++) previous[old]!.element.remove();
    if (moved.size === 0) return;
    reorderFocusItems(group, drawn, moved);
  }

  return { firstMarks, draw };
}
