/**
 * Write sorted line subpaths into path buffers.
 */
import type { LayerFrame, PipelineWarning, ResolvedColorScale } from "./types.js";
import type { Frame } from "./geometry-shared.js";
import { positionOf, removedWarning } from "./geometry-shared.js";
import { paintVector } from "./geometry-style.js";

export type LineBuffers = {
  positions: Float32Array;
  rowIndex: Uint32Array;
  frameRowIndex?: Uint32Array;
  pathOffsets: Uint32Array;
  strokes: (string | null)[];
  /** The first frame row of each subpath. */
  styleRows: ArrayLike<number>;
};

export function writeLineSubpaths(input: {
  frame: LayerFrame;
  fx: Frame;
  color: ResolvedColorScale | null;
  subpaths: readonly (readonly number[])[];
  includeFrameRows?: boolean;
}): LineBuffers {
  const { frame, fx, color, subpaths, includeFrameRows = false } = input;

  let total = 0;
  for (const rows of subpaths) total += rows.length;
  const positions = new Float32Array(total * 2);
  const rowIndex = new Uint32Array(total);
  const frameRowIndex = includeFrameRows ? new Uint32Array(total) : undefined;
  const pathOffsets = new Uint32Array(subpaths.length + 1);
  const styleRows = new Uint32Array(subpaths.length);
  let cursor = 0;

  // Continuous multi-series: monomorphic normalize + pixel map (no band/offset branch).
  const xNum = frame.xNumeric;
  const yNum = frame.yNumeric;
  if (fx.xScale.type !== "band" && fx.yScale.type !== "band" && xNum !== null && yNum !== null) {
    // PositionScale is ContinuousScale | BandScale; type guard above excludes band.
    const xScale = fx.xScale;
    const yScale = fx.yScale;
    const iw = fx.innerWidth;
    const ih = fx.innerHeight;
    const sourceRows = frame.rowIndex;
    for (let s = 0; s < subpaths.length; s++) {
      pathOffsets[s] = cursor;
      const rows = subpaths[s]!;
      styleRows[s] = rows[0]!;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]!;
        const tx = xScale.normalizeTransformed(xNum[row]!);
        const ty = yScale.normalizeTransformed(yNum[row]!);
        positions[cursor * 2] = tx * iw;
        positions[cursor * 2 + 1] = ih - ty * ih;
        rowIndex[cursor] = sourceRows[row]!;
        if (frameRowIndex !== undefined) frameRowIndex[cursor] = row;
        cursor++;
      }
    }
  } else {
    for (let s = 0; s < subpaths.length; s++) {
      pathOffsets[s] = cursor;
      const rows = subpaths[s]!;
      styleRows[s] = rows[0]!;
      for (const row of rows) {
        const tx = positionOf(fx.xScale, frame.xNumeric, frame.xValues, row);
        const ty = positionOf(fx.yScale, frame.yNumeric, frame.yValues, row);
        positions[cursor * 2] = tx * fx.innerWidth;
        positions[cursor * 2 + 1] = fx.innerHeight - ty * fx.innerHeight;
        rowIndex[cursor] = frame.rowIndex[row]!;
        if (frameRowIndex !== undefined) frameRowIndex[cursor] = row;
        cursor++;
      }
    }
  }
  pathOffsets[subpaths.length] = cursor;
  // One paint vector for all subpath representative rows (#1309).
  const strokes = paintVector(frame, "color", color, styleRows);
  return {
    positions,
    rowIndex,
    ...(frameRowIndex !== undefined && { frameRowIndex }),
    pathOffsets,
    strokes,
    styleRows,
  };
}

/** Number of rows in each group. */
function groupSizes(groups: LayerFrame["groups"], n: number): number[] {
  const sizes: number[] = [];
  for (let row = 0; row < n; row++) {
    const g = groups[row]!;
    while (sizes.length <= g) sizes.push(0);
    sizes[g]!++;
  }
  return sizes;
}

/**
 * Continuous multi-series line: one pass that filters, maps to pixels, and
 * buckets by group, straight into the path buffers.
 *
 * Returns null when the general path (bucket, sort, write) must run: every row
 * is dropped, a scale is not continuous, or `sortByX` finds x out of order.
 */
export function writeContinuousLineOnePass(input: {
  frame: LayerFrame;
  fx: Frame;
  color: ResolvedColorScale | null;
  warnings: PipelineWarning[];
  sortByX: boolean;
}): LineBuffers | null {
  const { frame, fx, color, warnings, sortByX } = input;
  const xNum = frame.xNumeric;
  const yNum = frame.yNumeric;
  if (fx.xScale.type === "band" || fx.yScale.type === "band" || xNum === null || yNum === null) {
    return null;
  }
  const xScale = fx.xScale;
  const yScale = fx.yScale;
  const iw = fx.innerWidth;
  const ih = fx.innerHeight;
  const sourceRows = frame.rowIndex;
  const groups = frame.groups;
  const n = frame.n;

  const sizes = groupSizes(groups, n);
  // Each group writes into its own span, which has room for all of its rows.
  const starts: number[] = [];
  let start = 0;
  for (const size of sizes) {
    starts.push(start);
    start += size;
  }
  const ends = starts.slice();
  const firstRows = new Uint32Array(sizes.length);
  const lastX = new Float64Array(sizes.length).fill(-Infinity);
  let positions = new Float32Array(n * 2);
  let rowIndex = new Uint32Array(n);
  let kept = 0;
  for (let row = 0; row < n; row++) {
    const xv = xNum[row]!;
    const yv = yNum[row]!;
    if (!Number.isFinite(xv) || !Number.isFinite(yv)) continue;
    const tx = xScale.normalizeTransformed(xv);
    const ty = yScale.normalizeTransformed(yv);
    if (Number.isNaN(tx) || Number.isNaN(ty)) continue;
    const g = groups[row]!;
    if (sortByX) {
      if (xv < lastX[g]!) return null;
      lastX[g] = xv;
    }
    const at = ends[g]!;
    if (at === starts[g]) firstRows[g] = row;
    positions[at * 2] = tx * iw;
    positions[at * 2 + 1] = ih - ty * ih;
    rowIndex[at] = sourceRows[row]!;
    ends[g] = at + 1;
    kept++;
  }
  if (kept === 0) return null;
  removedWarning(n - kept, frame.binding.index, warnings);

  const styleRows: number[] = [];
  const offsets = [0];
  let cursor = 0;
  for (let g = 0; g < sizes.length; g++) {
    const from = starts[g]!;
    const to = ends[g]!;
    if (to === from) continue;
    // Close the gap that dropped rows left.
    if (from > cursor) {
      positions.copyWithin(cursor * 2, from * 2, to * 2);
      rowIndex.copyWithin(cursor, from, to);
    }
    cursor += to - from;
    styleRows.push(firstRows[g]!);
    offsets.push(cursor);
  }
  if (kept < n) {
    positions = positions.slice(0, kept * 2);
    rowIndex = rowIndex.slice(0, kept);
  }
  return {
    positions,
    rowIndex,
    pathOffsets: Uint32Array.from(offsets),
    strokes: paintVector(frame, "color", color, styleRows),
    styleRows,
  };
}
