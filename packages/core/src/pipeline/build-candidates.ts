/**
 * CandidateStore construction for a completed pipeline scene.
 *
 * This is the sole outer seam. Source-backed and identity-indexed layers,
 * including their lazy lineage and datum resolution, remain implementation
 * details of this module.
 */
import { buildCandidateStore } from "../candidate-store.js";
import type { CandidateStore } from "../candidate-store.js";
import type { LineageStore } from "../identity.js";
import type { Scene } from "../scene.js";
import type { ColumnTable } from "../table.js";
import { createIdentityCandidateDatumResolver } from "./candidate-construction/datum.js";
import { createLazyIdentityIndex } from "./candidate-construction/identity-index.js";
import { createRawCandidateDatumColumnsResolver } from "./candidate-source-columns.js";
import { createRawResolverState } from "./candidate-source-state.js";
import type { FacetPanelDef } from "./facets.js";
import type {
  FinalizedLayerFrame,
  LayerBinding,
  MappedField,
  ResolvedColorScale,
} from "./types.js";
import type { SourceRegistry } from "./source-registry.js";

/**
 * Layers the author marked `inspect: false` (#1065). The store skips them
 * before either strategy runs.
 */
function uninspectableLayers(bindings: readonly LayerBinding[]): ReadonlySet<number> {
  const opted = new Set<number>();
  for (const [index, binding] of bindings.entries()) {
    if (binding.layer.inspect === false) opted.add(index);
  }
  return opted;
}

/**
 * Layers whose marks take the whole height of the panel as their hit area. One
 * bar owns one position on the category axis, so the space above it and half of
 * each gap beside it can only mean that bar. Tiles and boxes of a map or a
 * heatmap do not have this property.
 */
function barLayers(bindings: readonly LayerBinding[]): ReadonlySet<number> {
  const bars = new Set<number>();
  for (const [index, { layer }] of bindings.entries()) {
    if (layer.geom === "bar" || layer.geom === "col") bars.add(index);
  }
  return bars;
}

/** Whether each mark of a layer is one source row, so that its values are the cells of that row. */
function isSourceBacked(binding: LayerBinding): boolean {
  return (binding.layer.stat ?? "identity") === "identity" && binding.ruleForm !== "annotation";
}

/**
 * Build the store with one strategy per layer. The marks of a source-backed
 * layer resolve as whole columns, read through `sources`, which owns the tables
 * of the layers. Any other mark resolves through the identity index, which the
 * first such mark builds.
 */
export function buildPipelineCandidates(input: {
  scene: Scene;
  runId: number;
  flip: boolean;
  bindings: readonly LayerBinding[];
  panelFrames: readonly (readonly FinalizedLayerFrame[])[];
  facetPanels: readonly FacetPanelDef[];
  table: ColumnTable;
  sources: SourceRegistry;
  layerFields: readonly MappedField[][];
  color: ResolvedColorScale | null;
  fill: ResolvedColorScale | null;
  lineage: LineageStore<number>;
}): CandidateStore {
  const { scene, runId, flip, bindings, panelFrames, facetPanels, color, fill } = input;
  const allSourceBacked = bindings.every((binding) => isSourceBacked(binding));
  // Next to a stat layer, an area reports the values of its shared x grid, not of its rows.
  const columnLayers = new Set(
    bindings
      .filter(
        (binding) => allSourceBacked || (isSourceBacked(binding) && binding.layer.geom !== "area"),
      )
      .map((binding) => binding.index),
  );
  const sourceColumns = createRawCandidateDatumColumnsResolver({
    ...input,
    shared: createRawResolverState(bindings, color, fill),
    seriesPerPanel: !allSourceBacked && facetPanels.length > 1,
  });
  const indexedFrames = panelFrames.map((frames) =>
    frames.filter((frame) => !columnLayers.has(frame.binding.index)),
  );
  return buildCandidateStore(scene, {
    epoch: runId,
    flip,
    uninspectableLayers: uninspectableLayers(bindings),
    barLayers: barLayers(bindings),
    datum: createIdentityCandidateDatumResolver({
      ...input,
      getIdentityIndex: createLazyIdentityIndex(indexedFrames, facetPanels),
    }),
    datumColumns: (facts) => (columnLayers.has(facts.layerIndex) ? sourceColumns(facts) : null),
  });
}
