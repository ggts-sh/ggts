/** Batch focus-mask projection for GGPlot mark compositing. */

import type { BatchInteractionMask } from "@ggts-sh/core/internal";
import type { GeometryBatch } from "@ggts-sh/core";

export function indexFocusBatches(
  sceneBatches: readonly GeometryBatch[],
): ReadonlyMap<GeometryBatch, number> {
  return new Map(sceneBatches.map((batch, index) => [batch, index]));
}

/**
 * Project full-scene interaction masks onto a stratum batch subset using
 * scene batch identity. Mixed strata can share the index for one update.
 * Empty interactionMasks → empty result (no focus styling).
 */
export function resolveBatchFocusMasks(
  sceneBatches: readonly GeometryBatch[],
  batches: readonly GeometryBatch[],
  interactionMasks: readonly (BatchInteractionMask | null)[],
  focusBatchIndex?: ReadonlyMap<GeometryBatch, number>,
): (BatchInteractionMask | null)[] {
  if (interactionMasks.length === 0) return [];
  const indexByBatch = focusBatchIndex ?? indexFocusBatches(sceneBatches);
  return batches.map((batch) => {
    const index = indexByBatch.get(batch);
    return index === undefined ? null : (interactionMasks[index] ?? null);
  });
}
