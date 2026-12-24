/** Marching squares: the contour segments inside the cells of a grid. */
import { indexCellsByLevel, type ContourGrid } from "./contour-grid-index.js";

export type Pt = { x: number; y: number };

function edgeInterp(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  level: number,
): Pt {
  const d = bz - az;
  const t = Math.abs(d) < 1e-15 ? 0.5 : (level - az) / d;
  const u = Math.min(1, Math.max(0, t));
  return { x: ax + (bx - ax) * u, y: ay + (by - ay) * u };
}

function cellMask(values: readonly number[], level: number): number {
  if (!values.every((value) => Number.isFinite(value)) || !Number.isFinite(level)) return -1;
  let mask = 0;
  if (values[0]! >= level) mask |= 1;
  if (values[1]! >= level) mask |= 2;
  if (values[3]! >= level) mask |= 4;
  if (values[2]! >= level) mask |= 8;
  return mask;
}

/** Emit 0–2 undirected segments for one cell at one level (marching squares). */
export function cellSegments(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z00: number,
  z10: number,
  z01: number,
  z11: number,
  level: number,
): Array<[Pt, Pt]> {
  // Bitmask: corner ≥ level. corners: 0=SW, 1=SE, 2=NE, 3=NW
  const mask = cellMask([z00, z10, z01, z11], level);
  if (mask < 0) return [];
  if (mask === 0 || mask === 15) return [];

  const bottom = () => edgeInterp(x0, y0, z00, x1, y0, z10, level);
  const right = () => edgeInterp(x1, y0, z10, x1, y1, z11, level);
  const top = () => edgeInterp(x0, y1, z01, x1, y1, z11, level);
  const left = () => edgeInterp(x0, y0, z00, x0, y1, z01, level);

  // Standard MS cases (pair opposite edges; saddle uses average).
  switch (mask) {
    case 1:
    case 14:
      return [[bottom(), left()]];
    case 2:
    case 13:
      return [[bottom(), right()]];
    case 3:
    case 12:
      return [[left(), right()]];
    case 4:
    case 11:
      return [[right(), top()]];
    case 5: {
      // saddle
      const avg = (z00 + z10 + z01 + z11) / 4;
      return avg >= level
        ? [
            [bottom(), right()],
            [left(), top()],
          ]
        : [
            [bottom(), left()],
            [right(), top()],
          ];
    }
    case 6:
    case 9:
      return [[bottom(), top()]];
    case 7:
    case 8:
      return [[left(), top()]];
    case 10: {
      const avg = (z00 + z10 + z01 + z11) / 4;
      return avg >= level
        ? [
            [bottom(), left()],
            [right(), top()],
          ]
        : [
            [bottom(), right()],
            [left(), top()],
          ];
    }
    default:
      return [];
  }
}

/** Marching-squares segments for every complete cell on a regular grid. */
function gridCellSegments(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  grid: ContourGrid,
  level: number,
): Array<[Pt, Pt]> {
  const segs: Array<[Pt, Pt]> = [];
  for (let j = 0; j < ys.length - 1; j++) {
    for (let i = 0; i < xs.length - 1; i++) {
      const z00 = grid[j]![i];
      const z10 = grid[j]![i + 1];
      const z01 = grid[j + 1]![i];
      const z11 = grid[j + 1]![i + 1];
      // Inner index can be undefined when a row is short; skip incomplete cells.
      if (
        z00 === null ||
        z00 === undefined ||
        z10 === null ||
        z10 === undefined ||
        z01 === null ||
        z01 === undefined ||
        z11 === null ||
        z11 === undefined
      ) {
        continue;
      }
      segs.push(...cellSegments(xs[i]!, xs[i + 1]!, ys[j]!, ys[j + 1]!, z00, z10, z01, z11, level));
    }
  }
  return segs;
}

/** True when the cell to the right of and above a grid point has a value at its other corners. */
export function hasCorners(grid: ContourGrid, i: number, j: number): boolean {
  const above = grid[j + 1];
  return (
    above !== undefined &&
    grid[j]![i + 1] !== undefined &&
    above[i] !== undefined &&
    above[i + 1] !== undefined
  );
}

function indexedCellSegments(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  grid: ContourGrid,
  level: number,
  cells: readonly number[],
): Array<[Pt, Pt]> {
  const segs: Array<[Pt, Pt]> = [];
  const columns = xs.length - 1;
  for (const cell of cells) {
    const i = cell % columns;
    const j = (cell - i) / columns;
    segs.push(
      ...cellSegments(
        xs[i]!,
        xs[i + 1]!,
        ys[j]!,
        ys[j + 1]!,
        grid[j]![i]!,
        grid[j]![i + 1]!,
        grid[j + 1]![i]!,
        grid[j + 1]![i + 1]!,
        level,
      ),
    );
  }
  return segs;
}

export function* contourSegmentsByLevel(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  grid: ContourGrid,
  levels: readonly number[],
  sparseCells?: readonly number[],
) {
  const finite = levels.filter((level) => Number.isFinite(level));
  const index = indexCellsByLevel(xs.length - 1, ys.length - 1, grid, finite, sparseCells);
  for (let i = 0; i < finite.length; i++) {
    const level = finite[i]!;
    const cells = index?.[i] ?? sparseCells;
    const segments =
      cells === undefined
        ? gridCellSegments(xs, ys, grid, level)
        : indexedCellSegments(xs, ys, grid, level, cells);
    yield { level, segments };
  }
}
