import type { PanelCoordProjector } from "../coord-projector.js";
import type { PathsBatch } from "../scene.js";
import { isStepCurve, stepCorners, stepCornersPerSegment } from "../path-step.js";
import { ringCuts } from "../ring-cuts.js";

import type { PipelineWarning } from "./types.js";
import {
  MAX_COORD_VERTICES_PER_PANEL_LAYER,
  MAX_COORD_VERTICES_PER_SUBPATH,
  projectPoint,
  appendVertex,
  tessellateSegment,
  type CoordTessellationBudget,
  type ProjectedVertices,
} from "./coord-tessellation.js";

/** The vertices of one run of a path. Without `anchors` and `indices`, all are authored vertices. */
interface RunVertices {
  positions: ArrayLike<number>;
  projected: ArrayLike<number>;
  rows: ArrayLike<number>;
  anchors?: readonly number[];
  indices?: readonly number[];
}

function expandedStepVertices(
  { positions, projected, rows }: RunVertices,
  start: number,
  maxSyntheticVertices: number,
  curve: "step" | "step-hv" | "step-vh",
  project: (x: number, y: number) => readonly [number, number],
): RunVertices {
  const p = [positions[0]!, positions[1]!];
  const q = [projected[0]!, projected[1]!];
  const r = [rows[0]!];
  const a = [1];
  const indices = [start];
  let syntheticVertices = 0;
  for (let i = 1; i < rows.length; i++) {
    const priorX = positions[(i - 1) * 2]!;
    const priorY = positions[(i - 1) * 2 + 1]!;
    const x = positions[i * 2]!;
    const y = positions[i * 2 + 1]!;
    const corners = stepCorners(priorX, priorY, x, y, curve);
    for (let c = 0; c < corners.length; c++) {
      if (syntheticVertices >= maxSyntheticVertices) break;
      const corner = corners[c]!;
      p.push(corner.x, corner.y);
      q.push(...project(corner.x, corner.y));
      // First mid corner inherits prior row; subsequent (and hv/vh) use current.
      const source = curve === "step" && c === 0 ? i - 1 : i;
      r.push(rows[source]!);
      a.push(0);
      indices.push(start + source);
      syntheticVertices++;
    }
    p.push(x, y);
    q.push(projected[i * 2]!, projected[i * 2 + 1]!);
    r.push(rows[i]!);
    a.push(1);
    indices.push(start + i);
  }
  return { positions: p, projected: q, rows: r, anchors: a, indices };
}

type ProjectionState = {
  out: ProjectedVertices;
  panelExtraRemaining: number;
  capped: boolean;
};

type SubpathContext = {
  batch: PathsBatch;
  projectable: Uint8Array;
  sourceRingStarts: Uint32Array | undefined;
  rows: readonly number[];
  offsets: number[];
  strokes: (string | null)[];
  fills: (string | null)[] | undefined;
  linewidths: number[] | undefined;
  alphas: number[] | undefined;
  linetypeIndexes: number[] | undefined;
  remappedRingStarts: number[];
  runProject(start: number, end: number): boolean;
};

function appendStyle(ctx: SubpathContext, index: number): void {
  const { batch } = ctx;
  ctx.offsets.push(ctx.rows.length);
  ctx.strokes.push(batch.strokes[index] ?? null);
  ctx.fills?.push(batch.fills?.[index] ?? null);
  ctx.linewidths?.push(batch.linewidths?.[index] ?? batch.linewidth);
  ctx.alphas?.push(batch.alphas?.[index] ?? batch.alpha);
  ctx.linetypeIndexes?.push(batch.linetypeIndexes?.[index] ?? 0);
}

function projectNormalSubpath(
  ctx: SubpathContext,
  start: number,
  end: number,
  index: number,
): void {
  let runStart = start;
  while (runStart < end) {
    while (runStart < end && ctx.projectable[runStart] === 0) runStart++;
    if (runStart >= end) return;
    let runEnd = runStart + 1;
    while (runEnd < end && ctx.projectable[runEnd] === 1) runEnd++;
    if (ctx.runProject(runStart, runEnd)) appendStyle(ctx, index);
    runStart = runEnd + 1;
  }
}

function projectHoleSubpath(
  ctx: SubpathContext,
  start: number,
  end: number,
  index: number,
): boolean {
  if (ctx.sourceRingStarts === undefined || ctx.sourceRingStarts.length === 0) return false;
  const cuts = ringCuts(ctx.sourceRingStarts, start, end);
  if (cuts.length === 2) {
    if (!ctx.runProject(start, end)) return true;
    appendStyle(ctx, index);
    return true;
  }
  let emittedAny = false;
  for (let c = 0; c + 1 < cuts.length; c++) {
    const rs = cuts[c]!;
    const re = cuts[c + 1]!;
    if (re <= rs) continue;
    if (emittedAny) ctx.remappedRingStarts.push(ctx.rows.length);
    if (ctx.runProject(rs, re)) emittedAny = true;
  }
  if (emittedAny) appendStyle(ctx, index);
  return true;
}

function projectSubpaths(ctx: SubpathContext, dropped: { value: number }): void {
  const { batch } = ctx;
  for (let s = 0; s + 1 < batch.pathOffsets.length; s++) {
    const start = batch.pathOffsets[s]!;
    const end = batch.pathOffsets[s + 1]!;
    let invalid = false;
    for (let vertex = start; vertex < end; vertex++) {
      if (ctx.projectable[vertex] === 0) {
        invalid = true;
        break;
      }
    }
    if (batch.closed === true && batch.fills !== undefined && invalid) {
      dropped.value++;
      continue;
    }
    const hole =
      batch.closed === true &&
      batch.fills !== undefined &&
      ctx.sourceRingStarts !== undefined &&
      ctx.sourceRingStarts.length > 0;
    if (hole && projectHoleSubpath(ctx, start, end, s)) continue;
    projectNormalSubpath(ctx, start, end, s);
  }
}

function projectableVertices(
  batch: PathsBatch,
  projector: PanelCoordProjector,
  width: number,
  height: number,
  unprojected: Float64Array,
): { projected: Float64Array; projectable: Uint8Array; invalid: number } {
  const projected = new Float64Array(unprojected.length);
  const projectable = new Uint8Array(batch.positions.length / 2);
  let invalid = 0;
  for (let vertex = 0; vertex < projectable.length; vertex++) {
    const [x, y] = projectPoint(
      projector,
      width,
      height,
      unprojected[vertex * 2]!,
      unprojected[vertex * 2 + 1]!,
    );
    projected[vertex * 2] = x;
    projected[vertex * 2 + 1] = y;
    if (Number.isFinite(x) && Number.isFinite(y)) projectable[vertex] = 1;
    else invalid++;
  }
  return { projected, projectable, invalid };
}

function adjustInvalidBudget(
  invalid: number,
  batch: PathsBatch,
  sharedBudget: CoordTessellationBudget | undefined,
  state: ProjectionState,
): void {
  if (invalid === 0) return;
  const totalMandatory = sharedBudget?.mandatoryVertices ?? batch.positions.length / 2;
  const validMandatory = Math.max(0, totalMandatory - invalid);
  const allowedExtra = Math.max(0, MAX_COORD_VERTICES_PER_PANEL_LAYER - validMandatory);
  state.panelExtraRemaining = Math.min(state.panelExtraRemaining + invalid, allowedExtra);
  if (sharedBudget !== undefined) {
    sharedBudget.mandatoryVertices = validMandatory;
    sharedBudget.extraRemaining = Math.min(sharedBudget.extraRemaining + invalid, allowedExtra);
  }
  state.capped = validMandatory > MAX_COORD_VERTICES_PER_PANEL_LAYER;
}

function applyRingMetadata(batch: PathsBatch, remappedRingStarts: number[]): void {
  if (remappedRingStarts.length > 0) {
    batch.ringStarts = Uint32Array.from(remappedRingStarts);
    batch.fillRule = "evenodd";
  } else {
    if (batch.ringStarts !== undefined) delete batch.ringStarts;
    if (batch.fillRule !== undefined) delete batch.fillRule;
  }
}

function projectRun(
  batch: PathsBatch,
  projector: PanelCoordProjector,
  width: number,
  height: number,
  unprojected: Float64Array,
  projected: Float64Array,
  state: ProjectionState,
  runStart: number,
  runEnd: number,
): boolean {
  if (runEnd <= runStart) return false;
  const authoredCount = runEnd - runStart;
  const stepMode = isStepCurve(batch.curve) ? batch.curve : null;
  const desiredStepCorners =
    stepMode === null ? 0 : Math.max(0, stepCornersPerSegment(stepMode) * (authoredCount - 1));
  const stepCornerAllowance = Math.min(
    state.panelExtraRemaining,
    Math.max(0, MAX_COORD_VERTICES_PER_SUBPATH - authoredCount),
  );
  const authored: RunVertices = {
    positions: unprojected.subarray(runStart * 2, runEnd * 2),
    projected: projected.subarray(runStart * 2, runEnd * 2),
    rows: batch.rowIndex.subarray(runStart, runEnd),
  };
  const run =
    stepMode === null
      ? authored
      : expandedStepVertices(authored, runStart, stepCornerAllowance, stepMode, (x, y) =>
          projectPoint(projector, width, height, x, y),
        );
  const count = run.rows.length;
  const emittedStepCorners = count - authoredCount;
  if (emittedStepCorners < desiredStepCorners) state.capped = true;
  state.panelExtraRemaining -= emittedStepCorners;
  appendRun(run, runStart, projector, width, height, state);
  return true;
}

function appendRun(
  { positions, projected, rows, anchors, indices }: RunVertices,
  start: number,
  projector: PanelCoordProjector,
  width: number,
  height: number,
  state: ProjectionState,
): void {
  const { out } = state;
  const count = rows.length;
  appendVertex(out, projected[0]!, projected[1]!, rows[0]!, start, 1);
  let subpathExtraRemaining = Math.max(0, MAX_COORD_VERTICES_PER_SUBPATH - count);
  if (count > MAX_COORD_VERTICES_PER_SUBPATH) state.capped = true;
  for (let i = 1; i < count; i++) {
    const o = i * 2;
    const index = indices?.[i] ?? start + i;
    const anchor = anchors?.[i] ?? 1;
    const allowance = Math.min(subpathExtraRemaining, state.panelExtraRemaining);
    // Without room for more points, the curve of the segment only decides about the warning.
    if (allowance === 0 && state.capped) {
      appendVertex(out, projected[o]!, projected[o + 1]!, rows[i]!, index, anchor);
      continue;
    }
    const segmentBudget = { remaining: 1 + allowance, capped: false };
    const before = out.rows.length;
    tessellateSegment(
      projector,
      width,
      height,
      positions[o - 2]!,
      positions[o - 1]!,
      projected[o - 2]!,
      projected[o - 1]!,
      positions[o]!,
      positions[o + 1]!,
      projected[o]!,
      projected[o + 1]!,
      rows[i]!,
      index,
      out,
      segmentBudget,
    );
    const extraUsed = out.rows.length - before - 1;
    subpathExtraRemaining -= extraUsed;
    state.panelExtraRemaining -= extraUsed;
    state.capped ||= segmentBudget.capped;
    out.anchors[out.anchors.length - 1] = anchor;
  }
}

export function projectPathBatch(
  batch: PathsBatch,
  projector: PanelCoordProjector,
  width: number,
  height: number,
  warnings: PipelineWarning[],
  sharedBudget?: CoordTessellationBudget,
): void {
  const out: ProjectedVertices = { positions: [], rows: [], anchors: [], indices: [] };
  const offsets: number[] = [0];
  const strokes: (string | null)[] = [];
  const fills: (string | null)[] | undefined = batch.fills === undefined ? undefined : [];
  const linewidths: number[] | undefined = batch.linewidths === undefined ? undefined : [];
  const alphas: number[] | undefined = batch.alphas === undefined ? undefined : [];
  const linetypeIndexes: number[] | undefined =
    batch.linetypeIndexes === undefined ? undefined : [];
  let panelExtraRemaining =
    sharedBudget?.extraRemaining ??
    Math.max(0, MAX_COORD_VERTICES_PER_PANEL_LAYER - batch.positions.length / 2);
  let capped =
    (sharedBudget?.mandatoryVertices ?? batch.positions.length / 2) >
    MAX_COORD_VERTICES_PER_PANEL_LAYER;
  let invalidVertices = 0;
  let droppedFilledSubpaths = 0;
  // Path-like geoms are intentionally built in ordinary scale space so this
  // post-stat stage can split coordinate-invalid runs before projection.
  const unprojected = Float64Array.from(batch.positions);
  const projectedVertices = projectableVertices(batch, projector, width, height, unprojected);
  const { projected, projectable } = projectedVertices;
  invalidVertices = projectedVertices.invalid;

  const state: ProjectionState = {
    out,
    panelExtraRemaining,
    capped,
  };
  adjustInvalidBudget(invalidVertices, batch, sharedBudget, state);
  const runProject = (runStart: number, runEnd: number): boolean =>
    projectRun(batch, projector, width, height, unprojected, projected, state, runStart, runEnd);

  const remappedRingStarts: number[] = [];
  const dropped = { value: 0 };
  projectSubpaths(
    {
      batch,
      projectable,
      sourceRingStarts: batch.ringStarts,
      rows: out.rows,
      offsets,
      strokes,
      fills,
      linewidths,
      alphas,
      linetypeIndexes,
      remappedRingStarts,
      runProject,
    },
    dropped,
  );
  droppedFilledSubpaths = dropped.value;

  panelExtraRemaining = state.panelExtraRemaining;
  capped = state.capped;

  if (sharedBudget !== undefined) sharedBudget.extraRemaining = panelExtraRemaining;
  batch.positions = Float32Array.from(out.positions);
  batch.rowIndex = Uint32Array.from(out.rows);
  batch.pathOffsets = Uint32Array.from(offsets);
  batch.strokes = strokes;
  if (fills !== undefined) batch.fills = fills;
  if (linewidths !== undefined) batch.linewidths = Float32Array.from(linewidths);
  if (alphas !== undefined) batch.alphas = Float32Array.from(alphas);
  if (linetypeIndexes !== undefined) batch.linetypeIndexes = Uint8Array.from(linetypeIndexes);
  batch.semanticAnchors = Uint8Array.from(out.anchors);
  batch.semanticIndex = Uint32Array.from(out.indices);
  // Remap even-odd hole topology (#809 phase 9). Dropped compounds omit stale ringStarts.
  applyRingMetadata(batch, remappedRingStarts);
  if (invalidVertices > 0) {
    warnings.push({
      code: "coord-invalid-geometry",
      message:
        `Removed ${invalidVertices} path vertex/vertices outside the coordinate transform domain ` +
        `(layer ${batch.layerIndex}); ` +
        (droppedFilledSubpaths > 0
          ? `dropped ${droppedFilledSubpaths} closed filled subpath/subpaths with incomplete boundaries.`
          : "disconnected finite runs remain separate."),
    });
  }
  // Step corners were expanded explicitly before projection; renderer-side
  // step interpolation would otherwise create unprojected synthetic corners.
  if (isStepCurve(batch.curve)) batch.curve = "linear";
  if (capped) {
    warnings.push({
      code: "coord-tessellation-cap",
      message:
        `Coordinate tessellation reached its deterministic vertex cap on layer ${batch.layerIndex}; ` +
        "rendered topology remains bounded. Increase panel resolution only if the approximation is visibly coarse.",
    });
  }
}
