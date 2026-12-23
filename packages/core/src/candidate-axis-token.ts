import type { CellValue } from "./table.js";

export type CanonicalAxisToken =
  | Readonly<{ kind: "number"; value: number }>
  | Readonly<{ kind: "string"; value: string }>
  | Readonly<{ kind: "boolean"; value: boolean }>;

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
