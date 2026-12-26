/// <reference lib="dom" />
/**
 * Shared browser observation helpers for container resizing and canvas theme
 * invalidation across framework hosts.
 */

/**
 * Observe a plot container's width:
 * - synchronously delivers the initial rounded width (including zero)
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
  deliver(element.getBoundingClientRect().width);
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
 * - local plot `container` (when provided): `class`, `style`
 */
export function observeThemeChanges(container: Element | null, onChange: () => void): () => void {
  const observer = new MutationObserver(() => {
    onChange();
  });
  const docEl =
    container === null ? document.documentElement : container.ownerDocument.documentElement;
  observer.observe(docEl, {
    attributes: true,
    attributeFilter: ["class", "data-theme", "style"],
  });
  // A local theme provider can override canvas CSS without replacing chart props.
  if (container !== null) {
    observer.observe(container, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });
  }
  return () => {
    observer.disconnect();
  };
}
