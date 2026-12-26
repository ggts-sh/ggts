/**
 * Stable `./table.js` import path for the columnar data container.
 *
 * Free helpers live in table-coerce.ts; public types in table-types.ts; the
 * ColumnTable class in table-column.ts.
 */

export type {
  CellValue,
  Columns,
  Discreteness,
  FieldType,
  ParsedColumnOptions,
  Rows,
} from "./table-types.js";

/**
 * Stable-surface re-exports: the parsed/transformed column views stay
 * importable from `./table.js`. Consumed (pinned) by the column-view
 * surface test in tests/scale-transform.test.ts.
 */
export type { ParsedColumnView } from "./table-types.js";
export type { TransformedColumnView } from "./table-types.js";
export {
  cellToNumber,
  cellsToNumeric,
  discretenessOf,
  inferFieldType,
  isISODateString,
} from "./table-coerce.js";
export { ColumnTable } from "./table-column.js";
