/**
 * Identity candidate datum resolver — thin factory + attribute assembly.
 *
 * Locate: datum-locate.ts · Series: datum-series.ts · Values: datum-values.ts
 * Shared types: datum-types.ts · Represented-row filters: represented-rows.ts
 */
import type { CandidateBuildFacts, CandidateDatum } from "../../candidate-store.js";
import type { LineageRef, LineageStore } from "../../identity.js";
import type { Scene } from "../../scene.js";
import type { CellValue, ColumnTable } from "../../table.js";
import type { FacetPanelDef } from "../facets.js";
import type {
  FinalizedLayerFrame,
  LayerBinding,
  LayerFrame,
  MappedField,
  ResolvedColorScale,
} from "../types.js";
import { resolveCandidateLogicalValues } from "./datum-values.js";
import { identityBatchFacts, locateIdentityCandidate } from "./datum-locate.js";
import { resolveIdentitySeriesAndMode } from "./datum-series.js";
import type {
  IdentityBatchFacts,
  IdentityCandidateResolveContext,
  LocatedIdentityCandidate,
} from "./datum-types.js";
import type { CandidateIdentityIndex } from "./identity-index.js";
import type { SourceRegistry } from "../source-registry.js";
import { filterRepresentedSourceRows } from "./represented-rows.js";

// Public re-exports for characterization tests and external callers.
export { resolveOutlierContext } from "./datum-locate.js";
export { resolveCandidateSeries } from "./datum-series.js";

function resolveAnnotationIntercepts(input: {
  frame: LayerFrame | undefined;
  primitiveIndex: number;
}): {
  annotationRule: boolean;
  annotationX: CellValue;
  annotationY: CellValue;
} {
  const { frame, primitiveIndex } = input;
  if (frame?.binding.ruleForm !== "annotation") {
    return { annotationRule: false, annotationX: null, annotationY: null };
  }
  return {
    annotationRule: true,
    annotationX: frame.xIntercepts[primitiveIndex] ?? null,
    annotationY: frame.yIntercepts[primitiveIndex - frame.xIntercepts.length] ?? null,
  };
}

export function resolveRepresentedSourceRows(input: {
  outlierSourceRow: number | null;
  sourceRow: number | null;
  group: number;
  panelIndex: number;
  layerIndex: number;
  sourceRowsByGroup: Map<string, number[]>;
  sourceRowsByGroupX?: Map<string, number[]>;
  sourceRowsByGroupBin?: Map<string, number[]>;
  sourceRowsByGroupY?: Map<string, number[]>;
  frame: LayerFrame | undefined;
  table: ColumnTable;
  frameRow: number;
  lineage: LineageStore<number>;
  primitiveIndex: number;
}): { representedRows: readonly number[]; sourceOrder: number; lineageKey: number } {
  const {
    outlierSourceRow,
    sourceRow,
    group,
    panelIndex,
    layerIndex,
    sourceRowsByGroup,
    sourceRowsByGroupX,
    sourceRowsByGroupBin,
    sourceRowsByGroupY,
    frame,
    table,
    frameRow,
    lineage,
    primitiveIndex,
  } = input;

  // Outliers already pin an exact source row — do not re-expand via aggregate
  // group×x / bin indexes (those buckets contain every row the box represents).
  let representedRows: readonly number[] =
    outlierSourceRow === null
      ? (sourceRowsByGroup.get(`${panelIndex}:${layerIndex}:${group}`) ?? [])
      : [outlierSourceRow];
  if (sourceRow === null && outlierSourceRow === null && frame !== undefined) {
    const filterInput: Parameters<typeof filterRepresentedSourceRows>[0] = {
      frame,
      table,
      frameRow,
      baseRows: representedRows,
      group,
      panelIndex,
      layerIndex,
    };
    if (sourceRowsByGroupX) filterInput.sourceRowsByGroupX = sourceRowsByGroupX;
    if (sourceRowsByGroupBin) filterInput.sourceRowsByGroupBin = sourceRowsByGroupBin;
    if (sourceRowsByGroupY) filterInput.sourceRowsByGroupY = sourceRowsByGroupY;
    representedRows = filterRepresentedSourceRows(filterInput);
  }
  return {
    representedRows,
    sourceOrder: sourceRow ?? outlierSourceRow ?? primitiveIndex,
    lineageKey:
      sourceRow === null
        ? lineage.internShared(representedRows)
        : lineage.internSingleton(sourceRow),
  };
}

function resolveIdentityLineage(
  ctx: IdentityCandidateResolveContext,
  facts: CandidateBuildFacts,
  located: LocatedIdentityCandidate,
  group: number,
): { sourceOrder: number; lineageKey: LineageRef } {
  const { shared, sourceRow, outlierSourceRow, frameRow } = located;
  const { frame } = shared;
  const { primitiveIndex, layerIndex } = facts;
  const groupLineage = sourceRow === null && outlierSourceRow === null ? shared.groupLineage : null;
  const known = groupLineage?.get(group);
  if (known !== undefined) return { sourceOrder: primitiveIndex, lineageKey: known };
  const { sourceRowsByGroup, sourceRowsByGroupX, sourceRowsByGroupBin, sourceRowsByGroupY } =
    ctx.getIdentityIndex();
  const { sourceOrder, lineageKey } = resolveRepresentedSourceRows({
    outlierSourceRow,
    sourceRow,
    group,
    panelIndex: shared.indexedPanel,
    layerIndex,
    sourceRowsByGroup,
    sourceRowsByGroupX,
    sourceRowsByGroupBin,
    sourceRowsByGroupY,
    frame,
    table: ctx.table,
    frameRow,
    lineage: ctx.lineage,
    primitiveIndex,
  });
  groupLineage?.set(group, lineageKey);
  return { sourceOrder, lineageKey };
}

/** Value of a color or fill that a mark shows. */
function paintValue(located: LocatedIdentityCandidate, channel: "color" | "fill"): CellValue {
  const { shared, sourceRow, frameRow, sourceValue } = located;
  const { frame } = shared;
  const paint = frame?.binding[channel];
  if (paint === undefined) return null;
  const readsSource = sourceRow !== null && paint.field !== null;
  if (readsSource && (frame!.binding.layer.stat ?? "identity") === "identity") {
    return sourceValue(paint.field!);
  }
  const frameValue = (channel === "color" ? frame!.colorValues : frame!.fillValues)?.[frameRow];
  if (frameValue !== undefined) return frameValue;
  return readsSource ? sourceValue(paint.field!) : (paint.scaledConstant ?? paint.constant);
}

/** Value of a size, line width, alpha, shape, or line type that a mark shows. */
function styleValue(
  { sourceRow, frameRow, sourceValue }: LocatedIdentityCandidate,
  style: LayerBinding["size"] | undefined,
  frameValues: LayerFrame["sizeValues"] | undefined,
): CellValue {
  if (style === undefined) return null;
  if (sourceRow !== null && style.field !== null) return sourceValue(style.field);
  const frameValue = frameValues?.[frameRow];
  return frameValue === undefined ? (style.scaledConstant ?? style.constant) : frameValue;
}

function resolveIdentityCandidateDatum(
  ctx: IdentityCandidateResolveContext,
  facts: CandidateBuildFacts,
  shared: IdentityBatchFacts,
): CandidateDatum {
  const located = locateIdentityCandidate(ctx, facts, shared);
  const { frame, xField, yField } = shared;
  const { sourceRow, outlierSourceRow, frameRow, sourceValue } = located;
  const { primitiveIndex } = facts;
  const binding = frame?.binding;
  const { group, seriesRank, autoMode } = resolveIdentitySeriesAndMode(ctx, facts, located);
  const { sourceOrder, lineageKey } = resolveIdentityLineage(ctx, facts, located, group);
  const { xValue, yValue } = resolveCandidateLogicalValues({
    ...resolveAnnotationIntercepts({ frame, primitiveIndex }),
    outlierSourceRow,
    sourceRow,
    frame,
    frameRow,
    primitiveIndex,
    sourceValue,
    xField,
    yField,
  });
  return {
    xValue,
    yValue,
    colorValue: paintValue(located, "color"),
    fillValue: paintValue(located, "fill"),
    sizeValue: styleValue(located, binding?.size, frame?.sizeValues),
    linewidthValue: styleValue(located, binding?.linewidth, frame?.linewidthValues),
    alphaValue: styleValue(located, binding?.alpha, frame?.alphaValues),
    shapeValue: styleValue(located, binding?.shape, frame?.shapeValues),
    linetypeValue: styleValue(located, binding?.linetype, frame?.linetypeValues),
    seriesId: group,
    seriesRank,
    sourceOrder,
    lineage: lineageKey,
    autoMode,
  };
}

export function createIdentityCandidateDatumResolver(input: {
  scene: Scene;
  bindings: readonly LayerBinding[];
  panelFrames: readonly (readonly FinalizedLayerFrame[])[];
  facetPanels: readonly FacetPanelDef[];
  table: ColumnTable;
  sources: SourceRegistry;
  layerFields: readonly MappedField[][];
  color: ResolvedColorScale | null;
  fill: ResolvedColorScale | null;
  lineage: LineageStore<number>;
  getIdentityIndex: () => CandidateIdentityIndex;
}): (facts: CandidateBuildFacts) => CandidateDatum {
  const ctx: IdentityCandidateResolveContext = input;
  let shared: IdentityBatchFacts | null = null;
  return (facts) => {
    // The store asks batch by batch, so one entry is enough.
    if (shared?.batchIndex !== facts.batchIndex) shared = identityBatchFacts(ctx, facts);
    return resolveIdentityCandidateDatum(ctx, facts, shared);
  };
}
