/** Row-major cell index for contour levels. */
export type ContourGrid = readonly (readonly (number | null)[])[];

function firstGreater(levels: readonly number[], value: number): number {
  let low = 0;
  let high = levels.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (levels[middle]! <= value) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * Index row-major cells for ascending finite levels with O(grid cells + levels) scratch.
 * `cells` limits the search to the cells of a sparse grid.
 */
export function indexCellsByLevel(
  columns: number,
  rows: number,
  grid: ContourGrid,
  levels: readonly number[],
  cells?: readonly number[],
) {
  if (levels.length < 4 || !Number.isSafeInteger(columns * rows)) return null;
  const index: number[][] = Array.from({ length: levels.length }, () => []);
  // Bound scratch even when most cells span many levels.
  let remaining = 4 * (cells?.length ?? columns * rows);
  const add = (i: number, j: number): void => {
    const z00 = grid[j]![i] ?? NaN;
    const z10 = grid[j]![i + 1] ?? NaN;
    const z01 = grid[j + 1]![i] ?? NaN;
    const z11 = grid[j + 1]![i + 1] ?? NaN;
    const min = Math.min(z00, z10, z01, z11);
    const max = Math.max(z00, z10, z01, z11);
    if (!Number.isFinite(min) || !Number.isFinite(max) || !(max > min)) return;
    const from = firstGreater(levels, min);
    const to = firstGreater(levels, max);
    remaining -= to - from;
    if (remaining < 0) return;
    for (let level = from; level < to; level++) index[level]!.push(j * columns + i);
  };
  if (cells === undefined) {
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) add(i, j);
      if (remaining < 0) return null;
    }
  } else {
    for (const cell of cells) add(cell % columns, Math.floor(cell / columns));
  }
  return remaining < 0 ? null : index;
}
