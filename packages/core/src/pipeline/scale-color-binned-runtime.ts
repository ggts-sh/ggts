/** Runtime binned semantics registered only with binned color scales. */
import type { ColorScaleSpec } from "@ggts-sh/spec";

import { finiteExtent } from "../scales/train.js";
import { scaleTransform, type ScaleTransform } from "../scales/transform.js";
import type { CellValue } from "../table.js";

import { binnedTransformedValue, type BinnedRuntimeSemantics } from "./scale-color-binned-core.js";
import { resolveColorValueView } from "./scale-color-values.js";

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

/** Build raw-value → transformed-value semantics from the unfiltered column. */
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
