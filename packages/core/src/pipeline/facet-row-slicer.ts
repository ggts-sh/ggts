/** Group the rows of a layer by facet key, and slice them into panels. */
import type { ColumnTable } from "../table.js";

import { partitionByField, partitionByFields } from "./facets-tokens.js";
import type { FacetPanelDef } from "./facets-types.js";
import type { LayerPanelMembership, LayerPanelSlice } from "./layer-panel-data.js";

/** Encoded facet field values on a panel identity (by field name). */
function panelFacetEncodedValues(panel: FacetPanelDef): Map<string, string> {
  const out = new Map<string, string>();
  for (const factor of panel.identity.values) {
    out.set(factor.field, factor.encodedValue);
  }
  return out;
}

/** One array, so that all empty panels of a layer share a slice. */
const NO_ROWS: readonly number[] = [];

/**
 * Row buckets for one layer, keyed by the facet fields that layer actually
 * carries. `assertFacetForm` allows wrap XOR grid, so there are at most two.
 */
export type RowBuckets =
  | { fields: 1; byA: Map<string, number[]> }
  | { fields: 2; byAB: Map<string, Map<string, number[]>> };

/** Bucket the rows of a layer by the facet fields it carries. */
export function facetRowBuckets(table: ColumnTable, presentFields: readonly string[]): RowBuckets {
  // Both impossible-by-construction cases fail loudly rather than one throwing
  // and the other silently dropping fields: see the RowBuckets note above.
  if (presentFields.length > 2) {
    throw new Error(
      `layer partitions on ${presentFields.length} facet fields; wrap XOR grid allows at most 2`,
    );
  }
  return presentFields.length === 1
    ? { fields: 1, byA: partitionByField(table, presentFields[0]!) }
    : { fields: 2, byAB: partitionByFields(table, presentFields[0]!, presentFields[1]!) };
}

/** Slice a bucketed layer into the panel that asks for it. */
export function createFacetRowSlicer(
  filteredTable: ColumnTable,
  membership: LayerPanelMembership & { readonly buckets: RowBuckets },
): (panel: FacetPanelDef) => LayerPanelSlice {
  const { allGlobals, presentFields, buckets } = membership;
  // Grid panels that differ only in a field this layer lacks take the same rows.
  const sliceByRows = new Map<readonly number[], LayerPanelSlice>();

  return (panel: FacetPanelDef): LayerPanelSlice => {
    const panelEncoded = panelFacetEncodedValues(panel);
    // Every declared facet field appears on every panel identity (facets-wrap
    // and facets-grid build them all from the same fields), and presentFields
    // is a subset of those, so a miss here means the layout invariant broke.
    const wantedFor = (field: string): string => {
      const wanted = panelEncoded.get(field);
      if (wanted === undefined) {
        throw new Error(
          `facet panel identity is missing the facet field "${field}" the layer partitions on`,
        );
      }
      return wanted;
    };

    // A key with no rows is an empty panel, not an error: closed facet levels
    // and sparse grid combinations both name values the layer never sees.
    const keep =
      buckets.fields === 1
        ? (buckets.byA.get(wantedFor(presentFields[0]!)) ?? NO_ROWS)
        : (buckets.byAB.get(wantedFor(presentFields[0]!))?.get(wantedFor(presentFields[1]!)) ??
          NO_ROWS);

    let slice = sliceByRows.get(keep);
    if (slice === undefined) {
      // Keeping every row returns the original table instance — SourceRegistry
      // namespaces on object identity. An empty table takes this path too, so it
      // is never handed an empty subset.
      slice =
        keep.length === filteredTable.rowCount
          ? { table: filteredTable, globalSourceRows: allGlobals }
          : {
              table: filteredTable.subset(keep),
              globalSourceRows: keep.map((i) => allGlobals[i]!),
            };
      sliceByRows.set(keep, slice);
    }
    return slice;
  };
}
