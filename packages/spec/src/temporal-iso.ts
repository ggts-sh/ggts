/**
 * Zero-dependency Gregorian calendar math, strict ISO-8601 UTC epoch parsing,
 * and canonical parser key generation for lean render hot paths.
 *
 * Kept free of TypeBox, `Intl`, named temporal parsers, and exact-format
 * compilation so lean numeric and UTC-ISO bundles never pull `temporal-parse.ts`
 * or `temporal-parse-format.ts`.
 */
import type { TemporalParserSpec, TemporalPrecision } from "./temporal-parse-core.js";

const PRECISION_RANK: Readonly<Record<TemporalPrecision, number>> = {
  year: 0,
  quarter: 1,
  month: 2,
  date: 3,
  minute: 4,
  second: 5,
  millisecond: 6,
};

/** @internal Return the finer of two temporal precisions. */
export function finestPrecision(
  current: TemporalPrecision | null,
  candidate: TemporalPrecision,
): TemporalPrecision {
  return current === null || PRECISION_RANK[candidate] > PRECISION_RANK[current]
    ? candidate
    : current;
}

export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/** @internal Integer days in a Gregorian calendar month without Date allocations. */
export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/** The calendar repeats after 400 years. */
const YEARS_400_MS = 146_097 * 86_400_000;

/** @internal Convert calendar field scalars to UTC epoch ms (`Date.UTC` safe for years 0–99 and max Date range). */
export function utcEpochFields(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  millisecond: number,
): number {
  // `Date.UTC` reads the years 0 to 99 as 1900 to 1999; avoid shifting years
  // near JS Date's +275760 ceiling so Date.UTC does not overflow to NaN.
  return year > 200_000
    ? Date.UTC(year, month - 1, day, hour, minute, second, millisecond)
    : Date.UTC(year + 400, month - 1, day, hour, minute, second, millisecond) - YEARS_400_MS;
}

const UTC_OFFSET_RE = /^([+-])(\d{2}):?(\d{2})$/;

/** @internal Parse a `±HH:MM` or `±HHMM` UTC offset string into signed ms (never `-0`). */
export function parseUtcOffsetMs(offset: string): number | null {
  const match = UTC_OFFSET_RE.exec(offset);
  if (match === null) return null;
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  if (hours > 23 || minutes > 59) return null;
  const offsetMs = (hours * 60 + minutes) * 60_000;
  if (offsetMs === 0) return 0;
  return match[1] === "+" ? offsetMs : -offsetMs;
}

/** @internal Parse a numeric or numeric-string epoch value into validated epoch ms, or null. */
export function parseEpochMsValue(value: unknown, unit: "seconds" | "milliseconds"): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return null;
  const epochMs = unit === "seconds" ? numeric * 1000 : numeric;
  return Number.isFinite(new Date(epochMs).getTime()) ? epochMs : null;
}

/** @internal The number in `text` from `start` to `end`, or NaN if any char is not an ASCII digit. */
export function digits(text: string, start: number, end: number): number {
  let number = 0;
  for (let i = start; i < end; i++) {
    const digit = text.codePointAt(i)! - 48;
    if (!(digit >= 0 && digit <= 9)) return Number.NaN;
    number = number * 10 + digit;
  }
  return number;
}

/** @internal Fast length/prefix check for strict ISO YYYY-MM-DD[T| HH:MM...]. */
export function hasIsoDatePrefix(value: string): boolean {
  const len = value.length;
  if (len < 10 || (len > 10 && len < 16)) return false;
  const c0 = value.codePointAt(0);
  return c0 !== undefined && c0 >= 48 && c0 <= 57 && value[4] === "-" && value[7] === "-";
}

/** @internal Index past the fractional seconds digits (up to 9 digits) starting at index 20. */
export function parseIsoFractionEnd(value: string): number {
  let end = 20;
  while (end < 29 && digits(value, end, end + 1) >= 0) end++;
  return end;
}

function parseIsoOffsetMs(value: string, start: number): number {
  const rem = value.length - start;
  if (rem === 0) return 0;
  if (rem === 1) return value[start] === "Z" ? 0 : Number.NaN;
  const sign = value[start] === "+" ? 1 : value[start] === "-" ? -1 : 0;
  if (sign === 0) return Number.NaN;
  let offH = Number.NaN;
  let offM = Number.NaN;
  if (rem === 5) {
    offH = digits(value, start + 1, start + 3);
    offM = digits(value, start + 3, start + 5);
  } else if (rem === 6 && value[start + 3] === ":") {
    offH = digits(value, start + 1, start + 3);
    offM = digits(value, start + 4, start + 6);
  }
  if (Number.isNaN(offH + offM) || offH > 23 || offM > 59) return Number.NaN;
  return sign * (offH * 60 + offM) * 60_000;
}

/** @internal Precision of a validated strict ISO-8601 string. */
export function parseIsoPrecision(value: string): TemporalPrecision {
  if (value.length === 10) return "date";
  if (value[16] !== ":") return "minute";
  return value[19] === "." ? "millisecond" : "second";
}

function isValidIsoCalendar(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  millisecond: number,
): boolean {
  if (Number.isNaN(year + month + day + hour + minute + second + millisecond)) return false;
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return false;
  return hour <= 23 && minute <= 59 && second <= 59 && millisecond <= 999;
}

/**
 * Allocation-free strict ISO-8601 UTC epoch parser for lean hot paths.
 * Returns epoch milliseconds, or `undefined` when invalid or non-ISO.
 */
export function isoEpochMs(value: string): number | undefined {
  if (!hasIsoDatePrefix(value)) return undefined;
  const year = digits(value, 0, 4);
  const month = digits(value, 5, 7);
  const day = digits(value, 8, 10);
  let hour = 0;
  let minute = 0;
  let second = 0;
  let millisecond = 0;
  let end = 10;
  if (value.length > 10) {
    if ((value[10] !== "T" && value[10] !== " ") || value[13] !== ":") return undefined;
    hour = digits(value, 11, 13);
    minute = digits(value, 14, 16);
    end = 16;
    if (value[16] === ":") {
      second = digits(value, 17, 19);
      end = 19;
      if (value[19] === ".") {
        end = parseIsoFractionEnd(value);
        if (end === 20) return undefined;
        const used = Math.min(end, 23);
        millisecond = digits(value, 20, used) * 10 ** (23 - used);
      }
    }
  }
  const offsetMs = parseIsoOffsetMs(value, end);
  if (Number.isNaN(offsetMs)) return undefined;
  if (!isValidIsoCalendar(year, month, day, hour, minute, second, millisecond)) return undefined;
  const epochMs = utcEpochFields(year, month, day, hour, minute, second, millisecond) - offsetMs;
  return Number.isFinite(epochMs) ? epochMs : undefined;
}

function fnv1a(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index++) {
    const codePoint = value.codePointAt(index)!;
    hash ^= codePoint;
    hash = Math.imul(hash, 0x01000193);
    if (codePoint > 0xffff) index++;
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function canonicalTemporalParserKey(parser: TemporalParserSpec): string {
  if (typeof parser === "string") return `name:${parser}`;
  if ("epoch" in parser) return `epoch:${parser.epoch}`;
  return `format:${fnv1a(parser.format)}:${JSON.stringify(parser.format)}`;
}
