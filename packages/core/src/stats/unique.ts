/**
 * stat_unique — first-wins row deduplication on aesthetic key columns.
 * Clean-room contract against ggplot2 public behavior (no R source).
 *
 * Cells compare as Map keys do: NaN equals NaN, -0 equals +0, and 1 differs from "1".
 * Dates compare by time.
 */
import type { CellValue } from "../table.js";

export interface StatUniqueInput {
  /** Number of rows. */
  readonly n: number;
  /** Key columns, each with one cell per row. With no columns, all rows are equal. */
  readonly columns: readonly (readonly CellValue[])[];
}

export interface StatUniqueResult {
  /** Ascending panel-local indices of kept rows (first occurrence wins). */
  readonly keep: readonly number[];
}

/** The id of `key`: ids count up from 0 in the order of the first occurrence. */
function internKey<K>(ids: Map<K, number>, key: K): number {
  let id = ids.get(key);
  if (id === undefined) {
    id = ids.size;
    ids.set(key, id);
  }
  return id;
}

/** Return indices of first-seen unique keys in input order. */
export function statUnique({ n, columns }: StatUniqueInput): StatUniqueResult {
  // Two rows have the same id when all columns read so far are equal.
  const rowIds = new Float64Array(n);
  for (const column of columns) {
    const cellIds = new Map<CellValue, number>();
    const dateIds = new Map<number, number>();
    const pairIds = new Map<number, number>();
    for (let row = 0; row < n; row++) {
      const cell = column[row]!;
      // Cell ids are less than n, so date ids start at n.
      const id =
        cell instanceof Date ? n + internKey(dateIds, cell.getTime()) : internKey(cellIds, cell);
      // shortcut: exact up to 67 million rows (2n² < 2^53), use nested maps for more.
      rowIds[row] = internKey(pairIds, rowIds[row]! * 2 * n + id);
    }
  }
  const keep: number[] = [];
  for (let row = 0; row < n; row++) if (rowIds[row] === keep.length) keep.push(row);
  return { keep };
}
