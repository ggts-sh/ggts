/**
 * Shared helpers for facet partition (field resolution, value order, row match).
 */
import { didYouMean } from "@ggts-sh/spec/internal";
import type { FacetFieldRef } from "@ggts-sh/spec";

import { encodeKey } from "../scales/state.js";
import { bandKey } from "../scales/train.js";
import { createCellIds } from "../stats/cell-ids.js";
import type { CellValue } from "../table.js";
import { ColumnTable } from "../table.js";

import type { PipelineWarning } from "./types.js";
import { PipelineError } from "./types.js";

export function facetField(
  ref: FacetFieldRef | undefined,
  key: "wrap" | "rows" | "cols",
  table: ColumnTable,
): string | null {
  if (ref === undefined) return null;
  if (!table.has(ref.field)) {
    const suggestion = didYouMean(ref.field, table.fields);
    throw new PipelineError(
      "unknown-field",
      `/facet/${key}`,
      `Unknown facet field "${ref.field}" (available: ${table.fields.join(", ") || "none"}).` +
        (suggestion === undefined ? "" : ` Did you mean "${suggestion}"?`),
    );
  }
  return ref.field;
}

/**
 * Authoring key for facet label maps: string form of DomainValue
 * (`"null"` for null; `String(value)` otherwise).
 */
function facetLabelKey(value: CellValue): string {
  if (value === null) return "null";
  return String(value);
}

/** Display strip text: authored labels map, else bandKey(value). */
export function facetDisplayLabel(
  value: CellValue,
  labels: Readonly<Record<string, string>> | undefined,
): string {
  if (labels !== undefined) {
    const key = facetLabelKey(value);
    if (Object.prototype.hasOwnProperty.call(labels, key)) return labels[key]!;
  }
  return bandKey(value);
}

export interface FacetValuesOptions {
  /** Closed explicit order; when set, only these panels exist (empty allowed). */
  levels?: readonly (string | number | boolean | null)[];
  /** Spec path for diagnostics (e.g. `/facet/wrap/levels`). */
  path?: string;
  warnings?: PipelineWarning[];
}

/**
 * Distinct values of a facet column in panel order.
 *
 * Default (no levels): ascending — numeric for quantitative/temporal fields,
 * lexicographic for the rest — with null last (ggplot2's NA panel).
 *
 * With closed `levels`: authored order wins; levels absent from data still
 * produce empty panels; data values omitted from levels are dropped and
 * diagnosed (`facet-levels-missing` / `facet-levels-unknown`).
 */
export function facetValues(
  table: ColumnTable,
  field: string,
  options: FacetValuesOptions = {},
): CellValue[] {
  const { levels, path = `/facet`, warnings } = options;
  const column = table.column(field);
  const cellId = createCellIds();
  /** The first row of each different value, in the order of the rows. */
  const firstRows: number[] = [];
  for (let row = 0; row < column.length; row++) {
    if (cellId(column[row]!) === firstRows.length) firstRows.push(row);
  }

  if (levels !== undefined) {
    const ordered: CellValue[] = [];
    const levelKeys = new Set<string>();
    for (const level of levels) {
      const key = encodeKey(level);
      if (levelKeys.has(key)) continue;
      levelKeys.add(key);
      ordered.push(level);
    }
    if (warnings !== undefined) {
      const observed = new Map(firstRows.map((row) => [encodeKey(column[row]!), column[row]!]));
      const missing = ordered
        .filter((level) => !observed.has(encodeKey(level)))
        .map((level) => bandKey(level));
      const unknown = [...observed.entries()]
        .filter(([key]) => !levelKeys.has(key))
        .map(([, value]) => bandKey(value));
      if (missing.length > 0) {
        warnings.push({
          code: "facet-levels-missing",
          message:
            `Facet field "${field}" lists levels absent from the data (${missing.join(", ")}); ` +
            `empty panels are kept at path ${path}.`,
        });
      }
      if (unknown.length > 0) {
        warnings.push({
          code: "facet-levels-unknown",
          message:
            `Facet field "${field}" observed values omitted from closed levels (${unknown.join(", ")}); ` +
            `those rows are excluded from every panel at path ${path}.`,
        });
      }
    }
    return ordered;
  }

  const numeric = table.fieldType(field) === "nominal" ? null : table.numeric(field);
  // Decorate-sort-undecorate: precompute all three comparator keys once so
  // the O(k log k) sort never re-encodes or re-bandKeys a level (#1312).
  type Decorated = {
    value: CellValue;
    enc: string;
    band: string;
    num: number;
  };
  const decorated: Decorated[] = firstRows.map((row) => {
    const value = column[row]!;
    return {
      value,
      enc: encodeKey(value),
      // bandKey only on the nominal tier (matches pre-hoist short-circuit).
      // Numeric/temporal never read `band`; calling bandKey on Invalid Date
      // would throw via toISOString (Devin #1386).
      band: numeric !== null || value === null ? "" : bandKey(value),
      num: numeric?.[row] ?? 0,
    };
  });
  decorated.sort((a, b) => {
    if (a.value === null) return b.value === null ? 0 : 1;
    if (b.value === null) return -1;
    if (numeric !== null) return a.num - b.num;
    if (a.band === b.band) return a.enc.localeCompare(b.enc, "en");
    return a.band < b.band ? -1 : a.band > b.band ? 1 : 0;
  });
  return decorated.map((d) => d.value);
}
