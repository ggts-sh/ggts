/**
 * Partition a layer table into a facet panel (#589).
 *
 * ggplot2 map_facet_data semantics:
 * - layer has all facet fields → exact match to panel values
 * - layer has a subset (grid) → match present fields, replicate across missing
 * - layer has none → replicate full table into every panel
 */
import type { ColumnTable } from "../table.js";

import { requireFacetRuntime } from "./facet-registry.js";
import type { RowBuckets } from "./facet-row-slicer.js";
import type { FacetPanelDef } from "./facets-types.js";
import type { SourceRegistry } from "./source-registry.js";
import { NO_ROW } from "./types-no-row.js";

export interface LayerPanelSlice {
  table: ColumnTable;
  /**
   * Panel-local row → global source-row id (SourceRegistry).
   *
   * Readonly because panels that take the whole table, and their frames,
   * share one array.
   */
  globalSourceRows: readonly number[];
}

/**
 * Facet fields declared on the plot (order: wrap, then rows, then cols).
 */
export function facetFieldNames(
  facet:
    | {
        wrap?: { field: string };
        rows?: { field: string };
        cols?: { field: string };
      }
    | undefined,
): string[] {
  if (facet === undefined) return [];
  const names: string[] = [];
  if (facet.wrap !== undefined) names.push(facet.wrap.field);
  if (facet.rows !== undefined) names.push(facet.rows.field);
  if (facet.cols !== undefined) names.push(facet.cols.field);
  return names;
}

export interface LayerPanelSlicerInput {
  filteredTable: ColumnTable;
  filteredToSource: number[] | null;
  sourceId: number;
  registry: SourceRegistry;
  facetFields: readonly string[];
  faceted: boolean;
}

export interface LayerPanelMembership {
  allGlobals: number[];
  presentFields: string[];
  buckets: RowBuckets | null;
}

/**
 * Prepare a layer for slicing into every panel of a facet layout.
 *
 * Grouping the layer's rows by facet key once costs O(rows) for the whole
 * layer, where answering each panel by scanning cost O(rows) per panel. Rows
 * still replicate into several panels when the layer carries only some of the
 * facet fields; the key is those fields, so replication falls out of the
 * lookup rather than needing a scan.
 *
 * `filteredToSource` maps filtered-local index → unfiltered local index
 * (null = identity). `sourceId` + registry produce global ids.
 */
export function createLayerPanelSlicer(
  input: LayerPanelSlicerInput,
  cache?: WeakMap<ColumnTable, LayerPanelMembership>,
): (panel: FacetPanelDef) => LayerPanelSlice {
  const { filteredTable, filteredToSource, sourceId, registry, facetFields, faceted } = input;

  let membership = cache?.get(filteredTable);
  if (membership === undefined) {
    // Indexed by filtered-table row, not panel row: panel slices index into this
    // through their kept-row list.
    const allGlobals: number[] = [];
    const count = filteredTable.rowCount;
    // A valid last row proves the unfiltered local indexes map to one contiguous range.
    const last = filteredToSource ? NO_ROW : registry.toGlobal(sourceId, count - 1);
    if (last === NO_ROW) {
      for (let i = 0; i < count; i++) {
        allGlobals.push(registry.toGlobal(sourceId, filteredToSource?.[i] ?? i));
      }
    } else {
      for (let id = last - count + 1; id <= last; id++) allGlobals.push(id);
    }

    const presentFields =
      faceted && facetFields.length > 0 ? facetFields.filter((f) => filteredTable.has(f)) : [];

    const buckets =
      presentFields.length === 0
        ? null
        : requireFacetRuntime().facetRowBuckets(filteredTable, presentFields);
    membership = { allGlobals, presentFields, buckets };
    cache?.set(filteredTable, membership);
  }

  // Unfaceted, or no facet field on this layer → every panel takes the whole
  // table. globalSourceRows is readonly, so the panels can share one slice.
  if (membership.buckets === null) {
    const whole: LayerPanelSlice = {
      table: filteredTable,
      globalSourceRows: membership.allGlobals,
    };
    return () => whole;
  }
  return requireFacetRuntime().createFacetRowSlicer(filteredTable, {
    ...membership,
    buckets: membership.buckets,
  });
}
