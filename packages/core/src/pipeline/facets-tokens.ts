/**
 * Facet panel row partition (encodeKey preserves `"1"`/`1` and `0`/`-0`).
 *
 * One O(n) scan groups a layer's row indices by field value so panel slicing
 * can look up a bucket instead of re-scanning per panel (issue #183).
 */
import { encodeKey } from "../scales/state.js";
import { createCellIds } from "../stats/cell-ids.js";
import type { ColumnTable } from "../table.js";

/**
 * Single-pass partition of table rows by a facet field's encodeKey.
 * Row indices within each bucket preserve table order.
 */
export function partitionByField(table: ColumnTable, field: string): Map<string, number[]> {
  const map = new Map<string, number[]>();
  const column = table.column(field);
  const cellId = createCellIds();
  const buckets: number[][] = [];
  for (let i = 0; i < column.length; i++) {
    const id = cellId(column[i]!);
    if (id === buckets.length) {
      buckets.push([]);
      map.set(encodeKey(column[i]!), buckets[id]!);
    }
    buckets[id]!.push(i);
  }
  return map;
}

/**
 * Single-pass partition of table rows by the composite encodeKey of two facet
 * fields (grid rows × cols). Outer map keyed by `fieldA`, inner by `fieldB`;
 * row indices within each bucket preserve table order. Empty (a, b)
 * combinations are simply absent — a missing bucket is the caller's empty panel.
 * O(n), replacing per-cell bucket intersection over R·C cells (issue #183).
 */
export function partitionByFields(
  table: ColumnTable,
  fieldA: string,
  fieldB: string,
): Map<string, Map<string, number[]>> {
  const map = new Map<string, Map<string, number[]>>();
  const colA = table.column(fieldA);
  const colB = table.column(fieldB);
  const idA = createCellIds();
  const idB = createCellIds();
  const inners: Map<string, number[]>[] = [];
  const buckets = new Map<number, number[]>();
  for (let i = 0; i < colA.length; i++) {
    const a = idA(colA[i]!);
    if (a === inners.length) {
      inners.push(new Map());
      map.set(encodeKey(colA[i]!), inners[a]!);
    }
    const pair = a * colA.length + idB(colB[i]!);
    let bucket = buckets.get(pair);
    if (bucket === undefined) {
      buckets.set(pair, (bucket = []));
      inners[a]!.set(encodeKey(colB[i]!), bucket);
    }
    bucket.push(i);
  }
  return map;
}
