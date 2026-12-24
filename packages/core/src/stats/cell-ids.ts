import type { CellValue } from "../table.js";

/** The id of `key`: ids count up from 0 in the order of the first occurrence. */
export function internKey<K>(ids: Map<K, number>, key: K): number {
  let id = ids.get(key);
  if (id === undefined) {
    id = ids.size;
    ids.set(key, id);
  }
  return id;
}

const NEGATIVE_ZERO = Symbol("-0");

/** Ids of cells: two cells have the same id when their `encodeKey` is equal. */
export function createCellIds(): (cell: CellValue) => number {
  const ids = new Map<unknown, number>();
  const dates = new Map<number, Date>();
  return (cell) => {
    if (cell instanceof Date) {
      const time = cell.getTime();
      const first = dates.get(time) ?? cell;
      if (first === cell) dates.set(time, cell);
      return internKey(ids, first);
    }
    return internKey(ids, Object.is(cell, -0) ? NEGATIVE_ZERO : cell);
  };
}
