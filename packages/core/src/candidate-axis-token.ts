import type { CellValue } from "./table.js";

export type CanonicalAxisToken =
  | Readonly<{ kind: "number"; value: number }>
  | Readonly<{ kind: "string"; value: string }>
  | Readonly<{ kind: "boolean"; value: boolean }>;

/** Whether a mark with this value has a place on the axis, so that `canonicalAxisToken` is not null. */
export function isAxisValue(value: CellValue): value is Exclude<CellValue, null> {
  if (typeof value === "number") return Number.isFinite(value);
  if (value instanceof Date) return Number.isFinite(value.getTime());
  return typeof value === "string" || typeof value === "boolean";
}

export function canonicalAxisToken(value: CellValue): CanonicalAxisToken | null {
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? { kind: "number", value: time } : null;
  }
  if (typeof value === "number")
    return Number.isFinite(value)
      ? { kind: "number", value: Object.is(value, -0) ? 0 : value }
      : null;
  if (typeof value === "string") return { kind: "string", value };
  if (typeof value === "boolean") return { kind: "boolean", value };
  return null;
}
