import { canonicalAxisToken } from "./candidate-axis-token.js";
import { createLazyCandidateAxisGroups } from "./candidate-store-axis-groups.js";
import { createLazyCandidateOrders } from "./candidate-store-orders.js";
import {
  populateCandidateBuffers,
  type CandidateBufferState,
} from "./candidate-store-index-build.js";
import type { CandidateStoreIndexes } from "./candidate-store-index-types.js";
import { candidatePrimitiveCount } from "./candidate-geometry.js";
import type {
  CandidateFacts,
  CandidateStoreOptions,
  ResolvedCandidateInspectMode,
} from "./candidate-store-types.js";
import type { Scene } from "./scene.js";
import type { CellValue } from "./table.js";

export type { CandidateStoreIndexes } from "./candidate-store-index-types.js";

const NO_ROW = 0xffffffff;

/** ResolvedCandidateInspectMode → compact code; shared with pipeline candidate resolvers. */
export const AUTO_MODE_CODE = { exact: 0, x: 1, y: 2, xy: 3 } as const;

export const AUTO_MODES = [
  "exact",
  "x",
  "y",
  "xy",
] as const satisfies readonly ResolvedCandidateInspectMode[];

/**
 * Build candidate identity tables. Sorted orders and group() buckets wait for
 * their first use.
 */

export function buildCandidateStoreIndexes(
  scene: Scene,
  options: CandidateStoreOptions = {},
): CandidateStoreIndexes {
  const epoch = options.epoch ?? 0;
  const flip = options.flip ?? false;
  const hitTolerance = options.hitTolerance ?? 3;
  const uninspectable = options.uninspectableLayers;
  // Capacity-first construction: growable number[] buffers paid a push
  // (with capacity doubling) plus a full typed-array conversion copy per
  // candidate column. Upper-bound the candidate count up front and write
  // the final typed arrays directly; trim to the exact count at the end.
  let capacity = 0;
  for (const batch of scene.batches) {
    if (scene.panels[batch.panelIndex] === undefined) continue;
    if (uninspectable?.has(batch.layerIndex) === true) continue;
    // Exact candidate count (not primitiveCount): path batches reserve per
    // ANCHOR, not per tessellated vertex, and candidates:false batches
    // reserve nothing — otherwise map/area layers briefly reserve memory
    // for every vertex and pay 15 slice() copies to shrink it back.
    capacity += candidatePrimitiveCount(batch);
  }
  const batchIdsBuf = new Uint32Array(capacity);
  const primitiveIdsBuf = new Uint32Array(capacity);
  const panelIdsBuf = new Uint32Array(capacity);
  const rowsBuf = new Uint32Array(capacity);
  const seriesBuf = new Uint32Array(capacity);
  const ranksBuf = new Uint32Array(capacity);
  const sourcesBuf = new Uint32Array(capacity);
  const lineagesBuf = new Uint32Array(capacity);
  const autoModesBuf = new Uint8Array(capacity);
  const xsBuf = new Float32Array(capacity);
  const ysBuf = new Float32Array(capacity);
  const hasXBuf = new Uint8Array(capacity);
  const hasYBuf = new Uint8Array(capacity);
  const xValues: CellValue[] = [];
  const yValues: CellValue[] = [];
  // NaN / ±Infinity plot-px anchors make the traversal comparator's
  // subtraction unstable; tracked here so coincident grouping can pick a
  // finite-only fast path.
  let anyNonFiniteAnchor = false;
  const colorValues: CellValue[] = [];
  const fillValues: CellValue[] = [];
  const sizeValues: CellValue[] = [];
  const linewidthValues: CellValue[] = [];
  const alphaValues: CellValue[] = [];
  const shapeValues: CellValue[] = [];
  const linetypeValues: CellValue[] = [];
  const buildState: CandidateBufferState = {
    n: 0,
    anyNonFiniteAnchor: false,
    batchIds: batchIdsBuf,
    primitiveIds: primitiveIdsBuf,
    panelIds: panelIdsBuf,
    rows: rowsBuf,
    series: seriesBuf,
    ranks: ranksBuf,
    sources: sourcesBuf,
    lineages: lineagesBuf,
    autoModes: autoModesBuf,
    xs: xsBuf,
    ys: ysBuf,
    hasX: hasXBuf,
    hasY: hasYBuf,
    xValues,
    yValues,
    colorValues,
    fillValues,
    sizeValues,
    linewidthValues,
    alphaValues,
    shapeValues,
    linetypeValues,
  };
  const n = populateCandidateBuffers(scene, options, uninspectable, buildState);
  anyNonFiniteAnchor = buildState.anyNonFiniteAnchor;

  // Exact-count trim: when eligibility skipped primitives the capacity was
  // an upper bound, so slice the tails off (a view when exact — the common
  // all-candidates case — a copy otherwise).
  const trim = <T extends { slice(start: number, end: number): T; length: number }>(arr: T): T =>
    n === arr.length ? arr : arr.slice(0, n);
  const batchIds = trim(batchIdsBuf);
  const primitiveIds = trim(primitiveIdsBuf);
  const panelIds = trim(panelIdsBuf);
  const rows = trim(rowsBuf);
  const series = trim(seriesBuf);
  const ranks = trim(ranksBuf);
  const sources = trim(sourcesBuf);
  const lineages = trim(lineagesBuf);
  const autoModes = trim(autoModesBuf);
  const xs = trim(xsBuf);
  const ys = trim(ysBuf);
  const hasX = trim(hasXBuf);
  const hasY = trim(hasYBuf);

  const logicalValue = (id: number, axis: "x" | "y"): CellValue => {
    const value = (axis === "x" ? xValues : yValues)[id]!;
    if (value instanceof Date && Number.isFinite(value.getTime())) return new Date(value.getTime());
    return Object.is(value, -0) ? 0 : value;
  };

  const fact = (id: number): CandidateFacts | null => {
    if (!Number.isInteger(id) || id < 0 || id >= n) return null;
    const batchIndex = batchIds[id]!;
    const batch = scene.batches[batchIndex]!;
    const panelIndex = panelIds[id]!;
    const raw = rows[id]!;
    const xValue = logicalValue(id, "x");
    const yValue = logicalValue(id, "y");
    return {
      candidateIndex: id,
      id,
      epoch,
      batchIndex,
      primitiveIndex: primitiveIds[id]!,
      layerIndex: batch.layerIndex,
      panelIndex,
      panelId: scene.panels[panelIndex]!.id,
      rowIndex: raw === NO_ROW ? null : raw,
      kind: batch.kind,
      x: xs[id]!,
      y: ys[id]!,
      xValue,
      yValue,
      colorValue: colorValues[id] ?? null,
      fillValue: fillValues[id] ?? null,
      sizeValue: sizeValues[id] ?? null,
      linewidthValue: linewidthValues[id] ?? null,
      alphaValue: alphaValues[id] ?? null,
      shapeValue: shapeValues[id] ?? null,
      linetypeValue: linetypeValues[id] ?? null,
      xToken: canonicalAxisToken(xValue),
      yToken: canonicalAxisToken(yValue),
      seriesId: series[id]!,
      seriesRank: ranks[id]!,
      sourceOrder: sources[id]!,
      lineage: lineages[id]!,
      autoMode: AUTO_MODES[autoModes[id]!]!,
    };
  };

  const orders = createLazyCandidateOrders({
    n,
    panelIds,
    xs,
    ys,
    anyNonFiniteAnchor,
  });
  const group = createLazyCandidateAxisGroups({
    scene,
    n,
    flip,
    batchIds,
    panelIds,
    ranks,
    series,
    sources,
    hasX,
    hasY,
    xs,
    ys,
    logicalValue,
  });

  return {
    scene,
    epoch,
    flip,
    hitTolerance,
    n,
    batchIds,
    primitiveIds,
    panelIds,
    rows,
    series,
    ranks,
    sources,
    lineages,
    autoModes,
    xs,
    ys,
    hasX,
    hasY,
    orders,
    group,
    fact,
  };
}
