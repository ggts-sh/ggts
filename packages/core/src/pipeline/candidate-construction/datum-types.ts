/**
 * Shared context shapes for identity candidate datum resolution.
 * Implementation modules: datum-locate, datum-series, datum (factory).
 */
import type { LineageRef, LineageStore } from "../../identity.js";
import type { CellValue, ColumnTable } from "../../table.js";
import type { FacetPanelDef } from "../facets.js";
import type {
  FinalizedLayerFrame,
  LayerBinding,
  MappedField,
  ResolvedColorScale,
} from "../types.js";
import type { GeometryBatch, Scene } from "../../scene.js";
import type { CandidateIdentityIndex } from "./identity-index.js";
import type { SourceRegistry } from "../source-registry.js";

export interface IdentityCandidateResolveContext {
  scene: Scene;
  bindings: readonly LayerBinding[];
  panelFrames: readonly (readonly FinalizedLayerFrame[])[];
  facetPanels: readonly FacetPanelDef[];
  table: ColumnTable;
  /** Resolves a global source-row id to the table that actually owns it. */
  sources: SourceRegistry;
  layerFields: readonly MappedField[][];
  color: ResolvedColorScale | null;
  fill: ResolvedColorScale | null;
  lineage: LineageStore<number>;
  getIdentityIndex: () => CandidateIdentityIndex;
}

/** What every mark of one batch shares, so that a dense curve resolves it once. */
export interface IdentityBatchFacts {
  batchIndex: number;
  batch: GeometryBatch;
  frame: FinalizedLayerFrame | undefined;
  /** The panel number in the keys of the identity index for this frame. */
  indexedPanel: number;
  orderedGroups: readonly number[];
  xField: string | undefined;
  yField: string | undefined;
  colorField: string | undefined;
  fillField: string | undefined;
  /** Lineage by group, when each mark represents all rows of its group; otherwise null. */
  groupLineage: Map<number, LineageRef> | null;
}

/** Intermediate locate result before series/logical/lineage assembly. */
export interface LocatedIdentityCandidate {
  shared: IdentityBatchFacts;
  sourceRow: number | null;
  outlierSourceRow: number | null;
  frameRow: number;
  derivedGroup: number;
  sourceValue: (field: string | undefined) => CellValue;
}
