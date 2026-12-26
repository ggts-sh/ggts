/**
 * Legend entry → semantic-key index service.
 *
 * Owns the reactive opaque `LegendEntryKeyIndex` and `keysForLegend` lookup.
 */
import type { RenderModel } from "@ggts-sh/core";
import {
  buildLegendEntryKeyIndexForPlot,
  type LegendEntryAction,
  type LegendEntryKeyIndex,
} from "@ggts-sh/core/interaction";
import { untrack } from "svelte";

export type LegendEntryKeyIndexDeps = {
  model: () => RenderModel | null;
  /** A new object when the marks or their keys change. One index serves all sizes between. */
  marksEpoch: () => object;
  /** Per-row semantic key lookup. Hosts pass `semanticKeys.keyAt(i)`. */
  keyAt: (rowIndex: number) => PropertyKey | null;
};

/** Structural access surface consumed by legend-focus. */
export type LegendEntryKeyAccess = {
  readonly legendEntryKeyIndex: LegendEntryKeyIndex;
  keysForLegend(action: LegendEntryAction): readonly PropertyKey[];
};

/**
 * Create the legend entry-key index. Construction registers the `$derived.by`
 * that rebuilds the index when `marksEpoch` changes.
 */
export function createLegendEntryKeyIndex(deps: LegendEntryKeyIndexDeps): LegendEntryKeyAccess {
  const legendEntryKeyIndex: LegendEntryKeyIndex = $derived.by(() => {
    void deps.marksEpoch();
    const model = untrack(deps.model);
    return buildLegendEntryKeyIndexForPlot({
      model:
        model === null
          ? null
          : {
              scene: model.scene,
              candidates: model.candidates,
              layerFields: model.layerFields,
              layerScaledConstants: model.layerScaledConstants,
              scales: model.scales,
              lineage: model.lineage,
              row: (rowIndex, field) => model.row(rowIndex, field),
            },
      semanticKey: (rowIndex) => deps.keyAt(rowIndex),
    });
  });

  function keysForLegend(action: LegendEntryAction): readonly PropertyKey[] {
    return legendEntryKeyIndex.keysFor(action.identity);
  }

  return {
    get legendEntryKeyIndex() {
      return legendEntryKeyIndex;
    },
    keysForLegend,
  };
}
