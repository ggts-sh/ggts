/**
 * Apply data-changing runtime row filters before facets, stats, and scales.
 */
import {
  compileRuntimeRowIndexFilter,
  type RuntimeRowFilterClause,
  type RuntimeRowFilterScaleConfigs,
} from "../runtime-filter.js";
import type { ColumnTable } from "../table.js";

export function applyRuntimeRowFilters(
  table: ColumnTable,
  clauses: readonly RuntimeRowFilterClause[] | undefined,
  scaleConfigs?: RuntimeRowFilterScaleConfigs,
): { table: ColumnTable; sourceRows: number[] | null } {
  const active = clauses?.filter((clause) => clause.source !== "stat");
  if (active === undefined || active.length === 0) return { table, sourceRows: null };
  const accepts = compileRuntimeRowIndexFilter(
    active,
    (field) => (table.has(field) ? table.column(field) : []),
    scaleConfigs,
  );
  const sourceRows: number[] = [];
  for (let index = 0; index < table.rowCount; index++) {
    if (accepts(index)) sourceRows.push(index);
  }
  return { table: table.subset(sourceRows), sourceRows };
}
