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

export { plotRootInlineStyle } from "./root-style.js";

export {
  CLEAR_CONTROL_GAP_PX,
  CLEAR_CONTROL_HEIGHT_PX,
  resolveClearControlLayout,
  shouldRevealClearControl,
} from "@ggts-sh/core/interaction";
