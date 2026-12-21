/** Shared binned color/fill semantics: sorted bin lookup and OOB transforms. */
import type { ColorScaleSpec } from "@ggts-sh/spec";

import type { ScaleTransform } from "../scales/transform.js";

export interface BinBounds {
  readonly lower: number;
  readonly upper: number;
  readonly upperInclusive: boolean;
}

/** First bin (sorted by lower bound) containing value; undefined outside all bins. */
export function findSortedBinIndex(bins: readonly BinBounds[], value: number): number | undefined {
  if (!Number.isFinite(value) || bins.length === 0) return undefined;
  let low = 0;
  let high = bins.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (value < bins[middle]!.lower) high = middle;
    else low = middle + 1;
  }
  const index = low - 1;
  const bin = bins[index];
  if (bin === undefined || value > bin.upper || (value === bin.upper && !bin.upperInclusive))
    return undefined;
  return index;
}

/** Scale-order bin index in ascending transformed breaks: [b0,b1), ..., [b[n-1],bn]. */
export function findBreakBinIndex(breaks: readonly number[], value: number): number | undefined {
  if (!Number.isFinite(value) || breaks.length < 2) return undefined;
  let low = 0;
  let high = breaks.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (value < breaks[middle]!) high = middle;
    else low = middle + 1;
  }
  const index = Math.min(breaks.length - 2, low - 1);
  return index < 0 ? undefined : index;
}

/** Apply OOB policy and the forward transform exactly like the binned scale. */
export function binnedTransformedValue(
  oob: ColorScaleSpec["oob"],
  domain: readonly [number, number],
  transform: ScaleTransform,
  semantic: number,
): number | undefined {
  let bounded = semantic;
  if (bounded < domain[0] || bounded > domain[1]) {
    if (oob !== "squish") return undefined;
    bounded = Math.min(domain[1], Math.max(domain[0], bounded));
  }
  const transformed = transform.forward(bounded);
  return Number.isFinite(transformed) ? transformed : undefined;
}

export interface BinnedRuntimeSemantics {
  readonly transform: ScaleTransform;
  transformedValueOf(value: unknown): number | undefined;
}
