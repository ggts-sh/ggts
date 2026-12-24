/**
 * Builder/Svelte authoring data conversion.
 *
 * Accepts rows, columns, or named DataRef forms with Date cells; snapshots
 * inputs immutably for `gg()`; and materializes portable CellValue data
 * (ISO date/datetime strings) for `.spec()`. Geom sugar and GGBuilder live
 * in builder.ts.
 */

import type { AesInput } from "./normalize.js";
import { rememberRepeats } from "./remember-repeats.js";
import type { CellValue, DataRef, Scales } from "./schema.js";

/** A builder/Svelte data cell. Dates canonicalize to ISO before validation. */
export type AuthoringCellValue = CellValue | Date;
export type AuthoringRows = readonly Readonly<Record<string, AuthoringCellValue>>[];
export type AuthoringColumns = Readonly<Record<string, readonly AuthoringCellValue[]>>;
export type AuthoringDataRef =
  | { values: AuthoringRows }
  | { columns: AuthoringColumns }
  | { name: string };

/** Data accepted by gg(): authoring rows, columns, or a data reference. */
export type DataInput = AuthoringRows | AuthoringColumns | AuthoringDataRef;

function isDataRef(data: DataInput): data is AuthoringDataRef {
  if (Array.isArray(data)) return false;
  const keys = Object.keys(data);
  if (keys.length !== 1) return false;
  const key = keys[0]!;
  if (key === "name") return typeof (data as { name: unknown }).name === "string";
  if (key === "values") return Array.isArray((data as { values: unknown }).values);
  if (key === "columns") {
    const columns = (data as { columns: unknown }).columns;
    return typeof columns === "object" && columns !== null && !Array.isArray(columns);
  }
  return false;
}

function snapshotCell(value: AuthoringCellValue): AuthoringCellValue {
  return value instanceof Date ? new Date(value.getTime()) : value;
}

/** True when any cell is a Date (needs clone-on-snapshot / ISO materialization). */
function columnHasDate(values: readonly AuthoringCellValue[]): boolean {
  for (let i = 0; i < values.length; i++) {
    if (values[i] instanceof Date) return true;
  }
  return false;
}

/** Copy each row. Only the Date cells need a conversion. */
function copyRows<Cell extends AuthoringCellValue>(
  rows: AuthoringRows,
  dateCell: (value: Date, key: string) => Cell,
): Record<string, CellValue | Cell>[] {
  return rows.map((row) => {
    const copy: Record<string, AuthoringCellValue> = { ...row };
    for (const key of Object.keys(row)) {
      const value = copy[key];
      if (value instanceof Date) copy[key] = dateCell(value, key);
    }
    return copy as Record<string, CellValue | Cell>;
  });
}

function snapshotRows(rows: AuthoringRows): Record<string, AuthoringCellValue>[] {
  return copyRows(rows, snapshotCell);
}

function snapshotColumns(columns: AuthoringColumns): Record<string, AuthoringCellValue[]> {
  return Object.fromEntries(
    Object.entries(columns).map(([key, values]) => {
      // No Date cells: shallow-copy the column (slice) instead of per-cell map.
      // Isolates length/index mutation; ~4× faster on 30k-point competitive data.
      if (!columnHasDate(values)) return [key, values.slice()];
      return [key, values.map((value) => snapshotCell(value))];
    }),
  );
}

export function toAuthoringDataRef(data: DataInput): AuthoringDataRef {
  if (Array.isArray(data)) return { values: snapshotRows(data as AuthoringRows) };
  if (isDataRef(data)) {
    if ("name" in data) return data;
    if ("values" in data) return { values: snapshotRows(data.values) };
    return { columns: snapshotColumns(data.columns) };
  }
  return { columns: snapshotColumns(data as AuthoringColumns) };
}

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** The text of a Date cell in the column `key`. */
type DateText = (value: Date, key: string) => string;

function createDateText(calendarFields: ReadonlySet<string>): DateText {
  const dayText = rememberRepeats(
    (day: number) => new Date(day * DAY_MS).toISOString().split("T")[0]!,
  );
  const timeText = rememberRepeats((ms: number) => new Date(ms).toISOString().slice(10));
  const isoText = (value: Date) => {
    const time = Date.prototype.getTime.call(value);
    // Whole minutes have few times of day, so both parts of the text repeat.
    if (time % MINUTE_MS !== 0) return Date.prototype.toISOString.call(value);
    const day = Math.floor(time / DAY_MS);
    return dayText(day) + timeText(time - day * DAY_MS);
  };
  return (value, key) => (calendarFields.has(key) ? isoText(value).slice(0, 10) : isoText(value));
}

function portableColumns(
  columns: AuthoringColumns,
  calendarFields: ReadonlySet<string>,
  dateText: DateText,
): Record<string, CellValue[]> {
  return Object.fromEntries(
    Object.entries(columns).map(([key, values]) => {
      // Already-snapshotted non-Date columns need no ISO rewrite — share the
      // array. Second O(n) map was a top cost on line-3×10k toPortable().
      if (!calendarFields.has(key) && !columnHasDate(values)) {
        return [key, values as CellValue[]];
      }
      return [key, values.map((value) => (value instanceof Date ? dateText(value, key) : value))];
    }),
  );
}

/** Equal lists. A plain loop also compares empty slots, which `every` skips. */
function sameList<A, B>(a: readonly A[], b: readonly B[], same: (a: A, b: B) => boolean): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!same(a[i]!, b[i]!)) return false;
  return true;
}

/** Whether `copy` still holds the cells that a new copy of `data` would hold. */
function isCopyOf(copy: DataRef, data: AuthoringDataRef, dateText: DateText): boolean {
  // A cell that is an object is not a copy. It can change in place, so it is never equal.
  const sameCell = (cell: CellValue, value: AuthoringCellValue, key: string) =>
    (cell === null || typeof cell !== "object") &&
    Object.is(cell, value instanceof Date ? dateText(value, key) : value);
  if ("values" in copy && "values" in data)
    return sameList(copy.values, data.values, (row, other) => {
      if (row === undefined || other === undefined) return row === other;
      let fields = 0;
      for (const key in row) {
        const cell = row[key]!;
        if (!Object.hasOwn(other, key) || !sameCell(cell, other[key]!, key)) return false;
        fields++;
      }
      return fields === Object.keys(other).length;
    });
  if (!("columns" in copy && "columns" in data)) return false;
  const [left, right] = [copy.columns, data.columns];
  return sameList(
    Object.keys(left),
    Object.keys(right),
    (key, other) =>
      key === other && sameList(left[key]!, right[key]!, (a, b) => sameCell(a, b, key)),
  );
}

/** Portable copy of `data`, or `drawn` itself if that copy already holds equal data. */
export function toDataRef(
  data: AuthoringDataRef,
  calendarFields: ReadonlySet<string>,
  drawn?: DataRef,
): DataRef {
  const dateText = createDateText(calendarFields);
  if (drawn !== undefined && isCopyOf(drawn, data, dateText)) return drawn;
  if ("name" in data) return { ...data };
  if ("values" in data) return { values: copyRows(data.values, dateText) };
  return { columns: portableColumns(data.columns, calendarFields, dateText) };
}

function mappedField(value: AesInput[keyof AesInput]): string | null {
  if (typeof value === "string") return value;
  return value !== undefined && value !== null && "field" in value ? value.field : null;
}

/** Minimal state slice needed to decide calendar-date ISO truncation. */
export interface BuilderCalendarSource {
  readonly aes?: AesInput;
  readonly layers: readonly { readonly aes?: AesInput }[];
  readonly scales?: Scales;
}

/** Fields mapped on scales with temporalKind "date" (calendar ISO date cells). */
export function calendarDateFields(state: BuilderCalendarSource): ReadonlySet<string> {
  const fields = new Set<string>();
  const mappings = [
    ["x", ["x", "xmin", "xmax", "xend"]],
    ["y", ["y", "ymin", "ymax", "yend"]],
    ["color", ["color"]],
    ["fill", ["fill"]],
    ["size", ["size"]],
    ["linewidth", ["linewidth"]],
    ["alpha", ["alpha"]],
  ] as const;
  for (const [scale, channels] of mappings) {
    if (state.scales?.[scale]?.temporalKind !== "date") continue;
    for (const channel of channels) {
      const plotField = mappedField(state.aes?.[channel]);
      if (plotField !== null) fields.add(plotField);
      for (const layer of state.layers) {
        const layerField = mappedField(layer.aes?.[channel]);
        if (layerField !== null) fields.add(layerField);
      }
    }
  }
  return fields;
}
