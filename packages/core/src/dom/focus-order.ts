/// <reference lib="dom" />
/**
 * Minimal-move DOM reordering helper shared by svg-live and Svelte mark
 * batches so focused marks paint after unfocused marks while preserving
 * relative data order.
 */

export interface FocusReorderItem {
  readonly element: Element;
  readonly raised: boolean;
}

/**
 * Reorder `group`'s children so unraised items precede raised items in `items`
 * order, calling `insertBefore` only for items in `moved`.
 */
export function reorderFocusItems<T extends FocusReorderItem>(
  group: Element,
  items: readonly T[],
  moved: ReadonlySet<T>,
): void {
  let last: Element | null = null;
  for (const item of items) {
    if (item.raised) continue;
    if (moved.has(item)) {
      group.insertBefore(item.element, last === null ? group.firstChild : last.nextSibling);
    }
    last = item.element;
  }
  let following: Element | null = null;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i]!;
    if (!item.raised) continue;
    if (moved.has(item)) group.insertBefore(item.element, following);
    following = item.element;
  }
}
