/**
 * Pure plot sizing and accessible label helpers shared across hosts.
 */

/**
 * Pre-measure fallback for container-width plots (SSR and collapsed hosts).
 * 52rem at the common 16px root — matches docs `.plot-panel` max width.
 */
const DEFAULT_PLOT_WIDTH_PX = 832;
const DEFAULT_PLOT_HEIGHT_PX = 400;

export type ResolvePlotSizeInput = {
  /** Host width prop: fixed px, `"container"`, or omitted (container mode). */
  readonly width: number | "container" | undefined;
  readonly height: number | undefined;
  /** ResizeObserver content width when in container mode; null before first measure. */
  readonly containerWidth: number | null;
  /** Assembled spec width fallback. */
  readonly assembledWidth: number | undefined;
  /** Assembled spec height fallback. */
  readonly assembledHeight: number | undefined;
};

/**
 * True when the width prop is omitted or `"container"` (responsive layout).
 * Type predicate so fixed-mode branches narrow to `number`.
 */
export function isContainerWidthProp(
  width: number | "container" | undefined,
): width is "container" | undefined {
  return width === undefined || width === "container";
}

/**
 * Resolved plot pixel size for the pipeline and root style.
 * Container mode: measured container width, then assembled, then 832.
 * Fixed mode: the numeric width prop (assembled fallback unused once fixed).
 * Height: height prop, then assembled, then 400.
 */
export function resolvePlotSize(input: ResolvePlotSizeInput): {
  readonly width: number;
  readonly height: number;
} {
  const width = isContainerWidthProp(input.width)
    ? (input.containerWidth ?? input.assembledWidth ?? DEFAULT_PLOT_WIDTH_PX)
    : input.width;
  const height = input.height ?? input.assembledHeight ?? DEFAULT_PLOT_HEIGHT_PX;
  return { width, height };
}

/**
 * Resolve accessible plot label: explicit `ariaLabel`, then non-empty
 * `labs.title`, then `fallbackLabel` (typically `sceneLabel(scene)`), then `"Chart"`.
 */
export function plotLabel(input: {
  readonly ariaLabel?: string | undefined;
  readonly labsTitle?: string | undefined;
  readonly fallbackLabel?: string | undefined;
}): string {
  if (input.ariaLabel !== undefined) return input.ariaLabel;
  if (input.labsTitle !== undefined && input.labsTitle !== "") return input.labsTitle;
  return input.fallbackLabel ?? "Chart";
}
