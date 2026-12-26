/**
 * Pure plot-root layout chrome: inline size/theme style, responsive
 * breakpoint helpers, tooltip viewport clamp, and legend clear-control
 * anchor lookup.
 */

const DOCKED_TOOLTIP_MAX_WIDTH_PX = 480;

/**
 * True when a pinned tooltip should dock (width < 480).
 * Prefer `isTooltipDocked` at call sites that also gate on pin state.
 */
export function isDockedTooltipWidth(widthPx: number): boolean {
  return widthPx < DOCKED_TOOLTIP_MAX_WIDTH_PX;
}

/**
 * Whether the inspection tooltip (and root docked chrome class) should dock.
 * Unifies root class and Tooltip `docked` prop (both used pinned + width).
 */
export function isTooltipDocked(input: {
  readonly inspectionState: "transient" | "pinned" | "none" | null | undefined;
  readonly widthPx: number;
}): boolean {
  return input.inspectionState === "pinned" && isDockedTooltipWidth(input.widthPx);
}

/** Stable DOM id for the plot's inspection tooltip element. */
export function plotTooltipDomId(plotId: string): string {
  return `${plotId}-tooltip`;
}

/**
 * Capture-surface `aria-controls` when a pinned interactive tooltip is up.
 * Undefined otherwise (attribute omitted).
 *
 * Takes domain state (not pre-derived booleans) so hosts pass `inspection?.state`
 * and inspect `contentMode` directly — same shape as `isTooltipDocked`.
 */
export function resolveCaptureAriaControls(input: {
  readonly inspectionState: "transient" | "pinned" | "none" | null | undefined;
  readonly contentMode: "interactive" | "informational" | undefined;
  readonly plotId: string;
}): string | undefined {
  if (input.inspectionState !== "pinned" || input.contentMode !== "interactive") return undefined;
  return plotTooltipDomId(input.plotId);
}

export type PlotRootStyleInput = {
  /**
   * When true, emit the full size box (`height`, plus `width:100%` for
   * container-width plots) before theme tokens: canvas strata are out of
   * flow and overlays need a definite box.
   * Host: hasCanvas || interactive || emphasis || selection.
   */
  readonly needsSizedBox: boolean;
  /** True when the width prop is undefined or `"container"`. */
  readonly containerWidth: boolean;
  /** Fixed-width CSS uses scene dimensions (model scene with resolved fallback). */
  readonly sceneWidth: number;
  readonly sceneHeight: number;
  readonly themeStyle: string;
};

/**
 * Root `style` attribute value.
 * A fixed-width root always carries `width`: `container-type: inline-size`
 * zeroes its intrinsic inline size, so the svg cannot size it (#2084).
 * Sized box adds `height` (or `width:100%` for container-width plots), then
 * raw `themeStyle` (no extra separator).
 * Empty concatenation → `undefined` (matches host `… || undefined`).
 */
export function plotRootInlineStyle(input: PlotRootStyleInput): string | undefined {
  const sizeCss = input.needsSizedBox
    ? `width:${input.containerWidth ? "100%" : `${input.sceneWidth}px`};height:${input.sceneHeight}px;`
    : input.containerWidth
      ? ""
      : `width:${input.sceneWidth}px;`;
  return `${sizeCss}${input.themeStyle}` || undefined;
}

export {
  CLEAR_CONTROL_GAP_PX,
  CLEAR_CONTROL_HEIGHT_PX,
  resolveClearControlLayout,
  type ClearControlLayout,
} from "@ggts-sh/core/interaction";

/** Grace period after pointer leaves legend chrome before Clear fades for screenshots. */
export const CLEAR_HIDE_DELAY_MS = 2500;

/**
 * Whether the Clear control should paint (opacity / pointer-events) while a
 * series remains pressed. Host owns the hide timer; this pure gate only
 * combines pressed + chrome hover/focus + elapsed hide.
 */
export function shouldRevealClearControl(input: {
  readonly pressed: boolean;
  /** Pointer over legend targets/clear, or focus within that chrome. */
  readonly chromeActive: boolean;
  /** True once the post-leave hide delay has elapsed without re-entry. */
  readonly hideElapsed: boolean;
}): boolean {
  if (!input.pressed) return false;
  if (input.chromeActive) return true;
  return !input.hideElapsed;
}
