/** The table that resolveFacet reads to find the panel keys. */
import type { PortableSpec } from "@ggts-sh/spec";

import { ColumnTable, type CellValue } from "../table.js";

import { facetFieldNames } from "./layer-panel-data.js";

/**
 * Choose the table used to build facet layout (#608):
 * - `sources` is one filtered table per distinct SourceRegistry namespace
 *   (caller dedupes inherited plot tables so we do not double-count).
 * - Collect every complete source (has all facet fields).
 * - One complete source → discover facet levels on that source.
 * - Several complete sources → concatenate facet columns so resolveFacet
 *   discovers the union of panel keys (layers still slice by panel identity).
 * - None complete → fall back so resolveFacet can emit unknown-field.
 */
export function facetLayoutTable(
  facet: PortableSpec["facet"],
  sources: readonly ColumnTable[],
): ColumnTable {
  const fields = facetFieldNames(facet);
  if (fields.length === 0) {
    return sources[0] ?? ColumnTable.fromRows([]);
  }
  const complete = sources.filter((table) => fields.every((f) => table.has(f)));
  if (complete.length === 0) {
    // Fall back so resolveFacet emits a clear unknown-field.
    return sources[0] ?? ColumnTable.fromRows([]);
  }
  if (complete.length === 1) return complete[0]!;
  return unionFacetKeyColumns(complete, fields);
}

/** Concatenate facet-key columns from complete sources for layout discovery. */
function unionFacetKeyColumns(
  tables: readonly ColumnTable[],
  fields: readonly string[],
): ColumnTable {
  const columns: Record<string, CellValue[]> = {};
  for (const field of fields) columns[field] = [];
  for (const table of tables) {
    const cols = fields.map((f) => table.column(f));
    for (let row = 0; row < table.rowCount; row++) {
      for (let i = 0; i < fields.length; i++) {
        columns[fields[i]!]!.push(cols[i]![row]!);
      }
    }
  }
  return ColumnTable.fromColumns(columns);
}
