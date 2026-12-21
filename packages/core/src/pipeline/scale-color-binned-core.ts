/** Shared binned color/fill semantics: sorted bin lookup and runtime value mapping. */
import type { ColorScaleSpec } from "@ggts-sh/spec";

import { finiteExtent } from "../scales/train.js";
import { scaleTransform, type ScaleTransform } from "../scales/transform.js";
import type { CellValue } from "../table.js";

import { resolveColorValueView } from "./scale-color-values.js";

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

function runtimeBinnedDomain(
  config: ColorScaleSpec,
  semanticOf: (value: unknown) => number | undefined,
  semantic: ArrayLike<number>,
  transform: ScaleTransform,
): [number, number] | null {
  const bound = (value: unknown): number | undefined => {
    const parsed = semanticOf(value);
    return parsed !== undefined && Number.isFinite(parsed) ? parsed : undefined;
  };
  if (config.breaks !== undefined && config.breaks.length >= 2) {
    const lower = bound(config.breaks[0]);
    const upper = bound(config.breaks.at(-1));
    if (lower !== undefined && upper !== undefined) return [lower, upper];
  }
  if (config.domain !== undefined && config.domain.length === 2) {
    const lower = bound(config.domain[0]);
    const upper = bound(config.domain[1]);
    return lower !== undefined && upper !== undefined ? [lower, upper] : null;
  }
  const valid = Float64Array.from(semantic, (value) =>
    transform.valid(value) ? value : Number.NaN,
  );
  return finiteExtent([valid]);
}

/**
 * Build the binned scale's raw-value → transformed-value semantics from the
 * normalized scale config and its unfiltered column. Null when not binned.
 */
export function createBinnedRuntimeSemantics(input: {
  name: "color" | "fill";
  config: ColorScaleSpec;
  column: readonly CellValue[];
}): BinnedRuntimeSemantics | null {
  const { name, config, column } = input;
  if (config.type !== "binned") return null;
  const view = resolveColorValueView({ name, values: column, config, warnings: [] });
  const transform = scaleTransform(config.transform ?? "identity");
  const domain = runtimeBinnedDomain(
    config,
    (value) => view.semanticOf(value),
    view.semantic,
    transform,
  );
  return {
    transform,
    transformedValueOf(value: unknown): number | undefined {
      if (domain === null || value === null || value === undefined) return undefined;
      const semantic = view.semanticOf(value);
      if (semantic === undefined || !Number.isFinite(semantic)) return undefined;
      return binnedTransformedValue(config.oob, domain, transform, semantic);
    },
  };
}
