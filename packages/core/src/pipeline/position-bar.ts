/**
 * Bar-like stack/fill/dodge position adjustments (from zero baseline).
 */
import { positionStack } from "../positions/positions.js";

import { TRANSFORMED_ZERO_BASELINE } from "./position-baseline.js";
import { applyFrameDodge, barSlotKeys } from "./position-dodge.js";
import { isBarLike } from "./scale-axis-train.js";
import type { LayerFrame } from "./types.js";

export { barSlotKeys };

/**
 * Signed segment height from stack/fill ymin/ymax.
 * Positive runs: ymax − ymin. Negative runs stack below 0 with ymin more
 * negative than ymax, so the unsigned gap must be re-signed.
 */
export function signedStackSegmentHeight(ymin: number, ymax: number): number {
  if (!Number.isFinite(ymin) || !Number.isFinite(ymax)) return Number.NaN;
  const height = ymax - ymin;
  // Negative run: both edges ≤ 0 (ymax at the prior total, ymin further down).
  if (ymax <= 0 && ymin < 0) return -height;
  return height;
}

/** Apply stack/fill/dodge for bar-like geoms. Returns true when handled. */
export function applyBarLikePosition(frame: LayerFrame): boolean {
  const { binding } = frame;
  const geom = binding.layer.geom;
  if (!isBarLike(geom) || frame.yNumeric === null) return false;
  if (frame.xValues === null && frame.xNumeric === null) return true;
  const position = binding.layer.position ?? "identity";
  const y = frame.yNumeric;

  if (position === "stack" || position === "fill") {
    const slots = barSlotKeys(frame)!;
    const { ymin, ymax } = positionStack({ slots, groups: frame.groups, y, mode: position });
    frame.ymin = ymin;
    frame.ymax = ymax;
    // Fresh array — yNumeric may alias a table-cached column (identity) or a
    // stat series (forwardMeasureOnce with no transform); never mutate in place.
    // Only rewrite under identity measure transforms: with log/sqrt, ymin/ymax
    // live in transformed space and heights are not invertible to data values.
    if (frame.binding.yTransform === undefined) {
      const heights = new Float64Array(frame.n);
      for (let i = 0; i < frame.n; i++) {
        // positionStack coerces non-finite y to zero-height; keep NaN so
        // tooltips do not present missing measures as hard zeros.
        heights[i] = Number.isFinite(y[i]!)
          ? signedStackSegmentHeight(ymin[i]!, ymax[i]!)
          : Number.NaN;
      }
      frame.yNumeric = heights;
    }
    return true;
  }
  // identity / dodge: bars grow from the shared transformed-origin baseline.
  const baseline = TRANSFORMED_ZERO_BASELINE;
  const ymin = new Float64Array(frame.n);
  const ymax = new Float64Array(frame.n);
  for (let i = 0; i < frame.n; i++) {
    const v = Number.isFinite(y[i]!) ? y[i]! : baseline;
    ymin[i] = Math.min(baseline, v);
    ymax[i] = Math.max(baseline, v);
  }
  frame.ymin = ymin;
  frame.ymax = ymax;
  if (position === "dodge") {
    applyFrameDodge(frame, barSlotKeys(frame)!);
  }
  return true;
}
