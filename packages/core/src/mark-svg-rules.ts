/**
 * Shared pure SVG mark-attribute rules used by static SVG export, svg-live
 * patchers, and the Svelte scene renderer so all writers emit matching
 * classes, glow filter URLs, dash strings, and rounded focus opacity.
 */
import type { GeometryBatch } from "./scene.js";
import { px } from "./render-svg-format.js";

export type PaintRenderMode = "full" | "fallback";

/** Batch CSS class suffix distinguishing filled paths (`areas`) from stroked lines (`paths`). */
export function batchKindClass(batch: GeometryBatch): string {
  return batch.kind === "paths" && batch.fills !== undefined ? "areas" : batch.kind;
}

/** Glow filter `url(#...)` for paths/segments when `mode` is `"full"`, else `undefined`. */
export function batchGlowFilter(
  batch: GeometryBatch,
  mode: PaintRenderMode = "full",
  scope = "",
): string | undefined {
  if (mode === "fallback" || (batch.kind !== "paths" && batch.kind !== "segments")) {
    return undefined;
  }
  return batch.glow === undefined ? undefined : `url(#${scope}${batch.glow.id})`;
}

/** Space-delimited SVG `stroke-dasharray` value, or `undefined` when solid (empty). */
export function dashString(dash: readonly number[]): string | undefined {
  return dash.length === 0 ? undefined : dash.join(" ");
}

/**
 * Format effective mark opacity after applying `interactionMuted` when
 * `focused === false`. Matches static SVG omission: absent iff raw opacity is `1`
 * (values that merely round to `"1"` stay emitted).
 */
export function formatFocusOpacity(
  alpha: number,
  focused: boolean | undefined | null,
  mutedOpacity: number,
): string | undefined {
  const opacity = focused === false ? alpha * mutedOpacity : alpha;
  return opacity === 1 ? undefined : px(opacity);
}
