/// <reference lib="dom" />
/**
 * Shared browser observation helpers for container resizing and canvas theme
 * invalidation across framework hosts.
 */

/**
 * Observe a plot container's width:
 * - synchronously delivers the initial rounded width when already positive
 * - debounces ResizeObserver notifications with `requestAnimationFrame`
 * - retains the last positive width when the container collapses to zero
 *   while reporting `hasPositiveWidth = false`
 */
export function observeContainerWidth(
  element: Element,
  onWidth: (width: number, hasPositiveWidth: boolean) => void,
): () => void {
  let frame = 0;
  let lastPositiveWidth = 0;
  const deliver = (rawWidth: number): void => {
    const rounded = Math.round(rawWidth);
    const positive = rounded > 0;
    if (positive) lastPositiveWidth = rounded;
    onWidth(positive ? rounded : lastPositiveWidth, positive);
  };
  const initial = Math.round(element.getBoundingClientRect().width);
  if (initial > 0) deliver(initial);
  const observer = new ResizeObserver((entries) => {
    const nextWidth = entries[0]?.contentRect.width ?? 0;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      deliver(nextWidth);
    });
  });
  observer.observe(element);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  };
}

/**
 * Observe theme attribute mutations affecting canvas-rendered plots:
 * - `documentElement`: `class`, `data-theme`, `style`
 * - local plot `container`: `class`, `style`
 */
export function observeThemeChanges(container: Element, onChange: () => void): () => void {
  const observer = new MutationObserver(() => {
    onChange();
  });
  observer.observe(container.ownerDocument.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme", "style"],
  });
  // A local theme provider can override canvas CSS without replacing chart props.
  observer.observe(container, {
    attributes: true,
    attributeFilter: ["class", "style"],
  });
  return () => {
    observer.disconnect();
  };
}
