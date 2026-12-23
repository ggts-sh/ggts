/**
 * Equality of grammar props. An adapter uses it so that a parent which makes an equal
 * prop object again does not train and draw the plot again.
 */
import type { CellValue, DataRef, PortableSpec } from "@ggts-sh/spec";

/** Copy a prop with its live getters. Rows (`data`) stay the same object. */
export function snapshotValue(value: unknown, field?: string): unknown {
  if (field === "data" || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => snapshotValue(item));
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, snapshotValue(item, key)]),
  );
}

/** Equal content. Rows (`data`), functions, and class instances are equal only when they are the same object. */
export function sameValue(a: unknown, b: unknown, field?: string): boolean {
  if (Object.is(a, b)) return true;
  if (
    field === "data" ||
    a === null ||
    b === null ||
    typeof a !== "object" ||
    typeof b !== "object"
  )
    return false;
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (!Array.isArray(a) && Object.getPrototypeOf(a) !== Object.prototype) return false;
  const left = Object.entries(a);
  const right = Object.entries(b);
  return (
    left.length === right.length &&
    left.every(
      ([key, value], index) =>
        right[index]?.[0] === key && sameValue(value, right[index]?.[1], key),
    )
  );
}

/** Equal lists. A plain loop also compares empty slots, which `every` skips. */
function sameList<T>(a: readonly T[], b: readonly T[], same: (a: T, b: T) => boolean): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!same(a[i]!, b[i]!)) return false;
  return true;
}

/** A cell that is an object is not a copy. It can change in place, so it is never equal. */
const sameCell = (a: CellValue, b: CellValue): boolean =>
  Object.is(a, b) && (a === null || typeof a !== "object");

type Row = Readonly<Record<string, CellValue>>;

function sameRow(a: Row | undefined, b: Row | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  let fields = 0;
  for (const key in a) {
    const cell = a[key]!;
    if (!sameCell(cell, b[key]!) || (cell === undefined && !(key in b))) return false;
    fields++;
  }
  return fields === Object.keys(b).length;
}

function sameRows(a: DataRef | undefined, b: DataRef | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  if ("values" in a && "values" in b) return sameList(a.values, b.values, sameRow);
  if (!("columns" in a && "columns" in b)) return false;
  const [left, right] = [a.columns, b.columns];
  return sameList(
    Object.keys(left),
    Object.keys(right),
    (name, other) => name === other && sameList(left[name]!, right[name]!, sameCell),
  );
}

const withoutRows = ({ data: _rows, layers, ...plot }: PortableSpec) => ({
  ...plot,
  layers: layers.map(({ data: _layerRows, ...layer }) => layer),
});

/**
 * Equal plots with equal rows. Both must come from `assemblePortableSpec` without its `spec`
 * input: only then the rows are copies, and a row that the caller changed in place differs.
 */
export function samePlot(a: PortableSpec | null, b: PortableSpec | null): boolean {
  return (
    a !== null &&
    b !== null &&
    sameValue(withoutRows(a), withoutRows(b)) &&
    sameList([a, ...a.layers], [b, ...b.layers], (left, right) => sameRows(left.data, right.data))
  );
}
