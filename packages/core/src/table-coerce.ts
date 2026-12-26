/**
 * Field-type inference and numeric coercion helpers (no table instance).
 *
 * Free of `temporal-polyfill` and free of the global date-string parser
 * (temporal-source-gate). ISO-like strings use {@link isoEpochMs} from
 * `@ggts-sh/spec/temporal-core`; full temporal registry parsing lives behind
 * the optional temporal runtime (`installTemporal`).
 */
import { cellToNumber } from "@ggts-sh/spec";
import { classifyLeanTemporalColumn, isoEpochMs } from "@ggts-sh/spec/temporal-core";
import { getTemporalRuntime } from "./temporal-runtime.js";
import type { CellValue, Discreteness, FieldType } from "./table-types.js";

/** Strict-enough ISO predicate retained for public import compatibility. */
export function isISODateString(value: string): boolean {
  return isoEpochMs(value) !== undefined;
}

export function nonTemporalFieldType(column: readonly CellValue[]): FieldType {
  let sawNumber = false;
  let sawDate = false;
  let sawString = false;
  for (const value of column) {
    if (value === null) continue;
    switch (typeof value) {
      case "string":
        sawString = true;
        break;
      case "boolean":
        return "nominal";
      case "number":
        sawNumber = true;
        break;
      default:
        if (value instanceof Date && Number.isFinite(value.getTime())) sawDate = true;
        else return "nominal";
    }
  }
  if (sawString || (sawDate && sawNumber)) return "nominal";
  if (sawDate) return "temporal";
  return "quantitative";
}

/**
 * Deterministic field type inference without allocating discarded typed arrays.
 * With the temporal runtime installed (full package / tests), uses the shared
 * strict registry. On the lean render path, delegates to the shared single-pass
 * lean classifier from `@ggts-sh/spec/temporal-core`.
 */
export function inferFieldType(column: readonly CellValue[]): FieldType {
  const runtime = getTemporalRuntime();
  if (runtime !== null) {
    const decision =
      runtime.inferColumn === undefined
        ? runtime.parseColumn(column, "auto", {}).decision
        : runtime.inferColumn(column, {});
    return decision.status === "temporal" ? "temporal" : nonTemporalFieldType(column);
  }
  return classifyLeanTemporalColumn(column).fieldType;
}

export function discretenessOf(type: FieldType): Discreteness {
  return type === "nominal" ? "discrete" : "continuous";
}

export { cellToNumber };

/** Numeric view of a plain column (post-stat data outside a ColumnTable). */
export function cellsToNumeric(column: readonly CellValue[]): Float64Array {
  const out = new Float64Array(column.length);
  for (let index = 0; index < column.length; index++) out[index] = cellToNumber(column[index]!);
  return out;
}

/** Strict quantitative coercion for one cell (numbers, Dates, numeric strings). */
export function quantitativeCellValue(value: CellValue): number {
  if (typeof value === "number") return value;
  if (value instanceof Date) return value.getTime();
  return typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
}

/** Strict quantitative coercion for explicit linear/log scales. */
export function cellsToQuantitative(column: readonly CellValue[]): Float64Array {
  const out = new Float64Array(column.length);
  for (let index = 0; index < column.length; index++) {
    out[index] = quantitativeCellValue(column[index]!);
  }
  return out;
}
