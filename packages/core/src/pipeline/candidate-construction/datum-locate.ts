/**
 * Locate identity candidates: frame row, outlier context, mapped fields.
 */
import type { CandidateBuildFacts } from "../../candidate-store.js";
import type { GeometryBatch } from "../../scene.js";
import type { CellValue } from "../../table.js";
import type { SourceRegistry } from "../source-registry.js";
import type { LayerFrame, MappedField } from "../types.js";
import { resolveCandidateFrameRow } from "./frame-row.js";
import type {
  IdentityBatchFacts,
  IdentityCandidateResolveContext,
  LocatedIdentityCandidate,
} from "./datum-types.js";
import { representsWholeGroup } from "./represented-rows.js";

function resolveCandidateFieldChannels(fields: readonly MappedField[]): {
  xField: string | undefined;
  yField: string | undefined;
  colorField: string | undefined;
  fillField: string | undefined;
} {
  // Only source-table fields (not after_stat / source:"stat" names like stackpos).
  // bindot keeps real source rowIndex for aesthetics but y is computed (#803).
  const sourceField = (channel: string) =>
    fields.find((field) => field.channel === channel && field.source !== "stat")?.field;
  return {
    xField: sourceField("x"),
    yField: sourceField("y"),
    colorField: sourceField("color"),
    fillField: sourceField("fill"),
  };
}

/**
 * Read a mapped field for one candidate row.
 *
 * The row id is global across every registered source, and a layer carrying
 * its own `data` has its own table with its own fields (#589) — so the table
 * is resolved from the row, never assumed to be the plot's.
 */
function makeSourceValueLookup(
  sources: SourceRegistry,
  sourceRow: number | null,
): (field: string | undefined) => CellValue {
  return (field) => {
    if (sourceRow === null || field === undefined) return null;
    const located = sources.locate(sourceRow);
    if (located === null) return null;
    return located.table.column(field)[located.localRow]!;
  };
}

/**
 * Boxplot outlier source row for point primitives.
 *
 * `frame.box.outlierRow` holds finalized global SourceRegistry ids after
 * {@link finalizeFrameSourceRows} during panel assembly.
 */
export function resolveOutlierContext(input: {
  frame: LayerFrame | undefined;
  batch: GeometryBatch;
  primitiveIndex: number;
}): { outlierLocalRow: number | null; outlierSourceRow: number | null } {
  const { frame, batch, primitiveIndex } = input;
  const outlierSourceRow =
    frame?.box !== null && frame?.binding.layer.geom === "boxplot" && batch.kind === "points"
      ? (frame?.box.outlierRow[primitiveIndex] ?? null)
      : null;
  // outlierLocalRow kept for frame-row call sites; same global id (no panel remap).
  return { outlierLocalRow: outlierSourceRow, outlierSourceRow };
}

export function identityBatchFacts(
  ctx: IdentityCandidateResolveContext,
  { batchIndex, panelIndex, layerIndex }: CandidateBuildFacts,
): IdentityBatchFacts {
  const frame = ctx.panelFrames[panelIndex]?.[layerIndex];
  const { frameGroups, panelOfFrame } = ctx.getIdentityIndex();
  const indexedPanel = (frame && panelOfFrame.get(frame)) ?? panelIndex;
  return {
    batchIndex,
    batch: ctx.scene.batches[batchIndex]!,
    frame,
    indexedPanel,
    orderedGroups: frameGroups.get(`${indexedPanel}:${layerIndex}`) ?? [0],
    ...resolveCandidateFieldChannels(ctx.layerFields[layerIndex] ?? []),
    groupLineage: frame !== undefined && representsWholeGroup(frame) ? new Map() : null,
  };
}

export function locateIdentityCandidate(
  ctx: IdentityCandidateResolveContext,
  facts: CandidateBuildFacts,
  shared: IdentityBatchFacts,
): LocatedIdentityCandidate {
  const { frame, batch, orderedGroups } = shared;
  const { primitiveIndex, rowIndex: sourceRow } = facts;
  const { outlierLocalRow, outlierSourceRow } = resolveOutlierContext({
    frame,
    batch,
    primitiveIndex,
  });
  const { frameRow, derivedGroup } = resolveCandidateFrameRow({
    frame,
    batch,
    primitiveIndex,
    orderedGroups,
    outlierLocalRow,
  });
  return {
    shared,
    sourceRow,
    outlierSourceRow,
    frameRow,
    derivedGroup,
    sourceValue: makeSourceValueLookup(ctx.sources, sourceRow),
  };
}
