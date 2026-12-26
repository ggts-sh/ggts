/**
 * Value-level temporal parsing: named engines (ISO / period / ordered), epoch,
 * and the parseTemporal dispatcher. Exact format: temporal-parse-format.ts.
 * Calendar foundation + public types: temporal-parse-core.ts.
 *
 * Column inference and authoring helpers live in temporal-column.ts and
 * temporal.ts (facade). Public package exports re-export from temporal.ts.
 */

import {
  DEFAULT_PARTS,
  MONTH_DAY_REFERENCE_YEAR,
  TEMPORAL_PARSER_NAMES,
  daysInMonth,
  partsToEpoch,
  temporalParseFailure,
  timezoneValidationFailure,
  utcEpochFields,
  withMetadata,
  type DateParts,
  type TemporalParseOptions,
  type TemporalParseResult,
  type TemporalParserName,
  type TemporalParserSpec,
  type TemporalPrecision,
} from "./temporal-parse-core.js";
import { exactFormatConfigurationError, parseExactFormat } from "./temporal-parse-format.js";

// Stable public import path: re-export foundation surface from this module.
// TemporalParserSpecSchema lives in temporal-parse-schema.ts so this module
// carries no TypeBox runtime dependency.
export {
  MONTH_DAY_REFERENCE_YEAR,
  TEMPORAL_PARSER_NAMES,
  TemporalParseError,
  temporalParseFailure,
  temporalImplementation,
  type TemporalDisambiguation,
  type TemporalKind,
  type TemporalScaleKind,
  type TemporalParseOptions,
  type TemporalParseResult,
  type TemporalParserName,
  type TemporalParserSpec,
  type TemporalPrecision,
} from "./temporal-parse-core.js";

const OFFSET_RE = /^[+-]\d{2}:?\d{2}$/;
const YEAR_RE = /^\d{4}$/;
const YM_RE = /^(\d{4})[-/.](\d{1,2})$/;
const MY_RE = /^(\d{1,2})[-/.](\d{4})$/;
const YQ_RE = /^(\d{4})[-/.]?Q([1-4])$/i;
// Bare month-day, ISO recurring `--MM-DD`, or a full date whose year is dropped.
const MD_RE = /^(?:--)?(?:(\d{4})[-/.])?(\d{1,2})[-/.](\d{1,2})$/;
const ORDERED_DATE_RE =
  /^(\d{1,4})([-/.])(\d{1,4})\2(\d{1,4})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

/** The number in `text` from `start` to `end`, or NaN if one of these characters is no digit. */
function digits(text: string, start: number, end: number): number {
  let number = 0;
  for (let i = start; i < end; i++) {
    const digit = text.codePointAt(i)! - 48;
    if (!(digit >= 0 && digit <= 9)) return NaN;
    number = number * 10 + digit;
  }
  return number;
}

const ISO_FORMAT_FAILURE: TemporalParseResult = Object.freeze({
  ok: false,
  reason: "expected strict ISO YYYY-MM-DD with an optional time and offset",
});
const UTC_OPTIONS: TemporalParseOptions = Object.freeze({});

function hasIsoDatePrefix(value: string): boolean {
  const len = value.length;
  if (len < 10 || (len > 10 && len < 16)) return false;
  const c0 = value.codePointAt(0);
  return c0 !== undefined && c0 >= 48 && c0 <= 57 && value[4] === "-" && value[7] === "-";
}

function parseIsoFractionEnd(value: string): number {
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

function parseIsoPrecision(value: string): TemporalPrecision {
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

function parseIsoTime(
  value: string,
  parts: DateParts,
): { end: number; precision: TemporalPrecision } | null {
  if ((value[10] !== "T" && value[10] !== " ") || value[13] !== ":") return null;
  parts.hour = digits(value, 11, 13);
  parts.minute = digits(value, 14, 16);
  if (value[16] !== ":") return { end: 16, precision: "minute" };
  parts.second = digits(value, 17, 19);
  if (value[19] !== ".") return { end: 19, precision: "second" };
  const end = parseIsoFractionEnd(value);
  // One digit counts tenths, two count hundredths, and more than three are cut.
  const used = Math.min(end, 23);
  parts.millisecond = end === 20 ? NaN : digits(value, 20, used) * 10 ** (23 - used);
  return { end, precision: "millisecond" };
}

/**
 * YYYY-MM-DD, then an optional time: `T` or a space, HH:MM, `:SS`, a fraction of 1 to 9 digits,
 * and an offset. It reads the text by position: a time axis can have a new text in each row, and
 * a regular expression takes three times as long.
 */
function parseISO(value: string, options: TemporalParseOptions): TemporalParseResult {
  if (!hasIsoDatePrefix(value)) return ISO_FORMAT_FAILURE;
  const len = value.length;
  const parts: DateParts = {
    year: digits(value, 0, 4),
    month: digits(value, 5, 7),
    day: digits(value, 8, 10),
    hour: 0,
    minute: 0,
    second: 0,
    millisecond: 0,
  };
  let precision: TemporalPrecision = "date";
  let end = 10;
  if (len > 10) {
    const time = parseIsoTime(value, parts);
    if (time === null) return ISO_FORMAT_FAILURE;
    end = time.end;
    precision = time.precision;
  }
  const offset = end < len ? value.slice(end) : undefined;
  const { year, month, day, hour, minute, second, millisecond } = parts;
  if (
    Number.isNaN(year + month + day + hour + minute + second + millisecond) ||
    (offset !== undefined && offset !== "Z" && !OFFSET_RE.test(offset))
  )
    return ISO_FORMAT_FAILURE;
  const kind = len > 10 ? "datetime" : "date";
  return withMetadata(partsToEpoch(parts, options, offset, kind), kind, precision);
}

/**
 * Polyfill-free strict ISO-8601 UTC parse with fast length/first-digit
 * rejection, integer calendar validation, and exact date/minute/second/
 * millisecond precision reporting.
 */
export function parseIsoUtc(value: string): TemporalParseResult {
  if (!hasIsoDatePrefix(value)) return ISO_FORMAT_FAILURE;
  const epochMs = isoEpochMs(value);
  if (epochMs === undefined) return parseISO(value, UTC_OPTIONS);
  const precision = parseIsoPrecision(value);
  return {
    ok: true,
    epochMs,
    kind: precision === "date" ? "date" : "datetime",
    precision,
  };
}

function parsePeriod(
  value: string,
  parser: "year" | "ym" | "my" | "yq",
  options: TemporalParseOptions,
): TemporalParseResult {
  if (parser === "year") {
    if (!YEAR_RE.test(value)) return temporalParseFailure("expected exactly four year digits");
    return withMetadata(
      partsToEpoch({ year: Number(value), ...DEFAULT_PARTS }, options, undefined, "date"),
      "date",
      "year",
    );
  }
  const match =
    parser === "ym" ? YM_RE.exec(value) : parser === "my" ? MY_RE.exec(value) : YQ_RE.exec(value);
  if (match === null) return temporalParseFailure(`value does not match ${parser}`);
  const year = Number(parser === "my" ? match[2] : match[1]);
  const month =
    parser === "yq"
      ? (Number(match[2]) - 1) * 3 + 1
      : Number(parser === "my" ? match[1] : match[2]);
  return withMetadata(
    partsToEpoch(
      { year, month, day: 1, hour: 0, minute: 0, second: 0, millisecond: 0 },
      options,
      undefined,
      "date",
    ),
    "date",
    parser === "yq" ? "quarter" : "month",
  );
}

/**
 * Month-day without a year: `MM-DD`, ISO recurring `--MM-DD`, or a full date
 * whose year is discarded. Everything resolves into MONTH_DAY_REFERENCE_YEAR,
 * so the same calendar day from any two years is the same instant.
 *
 * Month and day survive; day-of-year does not. That is deliberate — projecting
 * day-of-year moves every leap-year observation by a day.
 */
function parseMonthDay(value: string, options: TemporalParseOptions): TemporalParseResult {
  const match = MD_RE.exec(value);
  if (match === null)
    return temporalParseFailure(
      "expected MM-DD, --MM-DD, or a full date to take the month-day from",
    );
  return withMetadata(
    partsToEpoch(
      {
        year: MONTH_DAY_REFERENCE_YEAR,
        month: Number(match[2]),
        day: Number(match[3]),
        hour: 0,
        minute: 0,
        second: 0,
        millisecond: 0,
      },
      options,
      undefined,
      "date",
    ),
    "date",
    "date",
  );
}

/** Ordered date-family base names (ymd/ydm/…); used by parseOrdered and AUTO_ORDERED_PARSERS. */
const DATE_ORDERS = new Set(["ymd", "ydm", "mdy", "myd", "dmy", "dym"]);

/** @internal Period parser names checked before ordered date candidates during auto inference. */
export const PERIOD_PARSERS = ["year", "ym", "my", "yq"] as const;

/** @internal Ordered parser names considered during automatic temporal inference. */
export const AUTO_ORDERED_PARSERS: readonly TemporalParserName[] = TEMPORAL_PARSER_NAMES.filter(
  (parser): parser is TemporalParserName => DATE_ORDERS.has(parser.split("_")[0]!),
);

const FOUR_DIGIT_YEAR_TOKEN_RE = /(?:^|[-/.])\d{4}(?:[-/.]|[T ]|$)/;
const DASH_YMD_PREFIX_RE = /^\d{4}-\d{2}-\d{2}/;

/** @internal True when a string contains a four-digit year token eligible for auto ordered inference. */
export function hasFourDigitYearToken(value: string): boolean {
  return FOUR_DIGIT_YEAR_TOKEN_RE.test(value);
}

/** @internal True when a string starts with YYYY-MM-DD (excluded from ordered auto candidates). */
export function hasDashYmdPrefix(value: string): boolean {
  return value.includes("-") && DASH_YMD_PREFIX_RE.test(value);
}

function parseOrdered(
  value: string,
  parser: TemporalParserName,
  options: TemporalParseOptions,
): TemporalParseResult {
  const [order, timePrecision] = parser.split("_") as [string, string | undefined];
  if (!DATE_ORDERS.has(order)) return temporalParseFailure(`unsupported ordered parser ${parser}`);
  const match = ORDERED_DATE_RE.exec(value);
  if (match === null) return temporalParseFailure(`value does not match ${parser}`);
  const values = [Number(match[1]), Number(match[3]), Number(match[4])];
  const mapped: Record<string, number> = {};
  for (let index = 0; index < order.length; index++) mapped[order[index]!] = values[index]!;
  const hasMinute = match[5] !== undefined;
  const hasSecond = match[7] !== undefined;
  if (timePrecision === undefined && hasMinute)
    return temporalParseFailure(`${parser} does not accept a time`);
  if (timePrecision === "hm" && (!hasMinute || hasSecond))
    return temporalParseFailure(`${parser} requires hour and minute only`);
  if (timePrecision === "hms" && !hasSecond)
    return temporalParseFailure(`${parser} requires hour, minute, and second`);
  const parts: DateParts = {
    year: mapped["y"]!,
    month: mapped["m"]!,
    day: mapped["d"]!,
    hour: Number(match[5] ?? 0),
    minute: Number(match[6] ?? 0),
    second: Number(match[7] ?? 0),
    millisecond: 0,
  };
  const precision: TemporalPrecision =
    timePrecision === "hm" ? "minute" : timePrecision === "hms" ? "second" : "date";
  return withMetadata(
    partsToEpoch(parts, options, undefined, timePrecision === undefined ? "date" : "datetime"),
    timePrecision === undefined ? "date" : "datetime",
    precision,
  );
}

/** Returns a stable reason when parser options are invalid independent of data. */
export function temporalParserConfigurationError(
  parser: TemporalParserSpec | "auto",
  options: TemporalParseOptions = {},
): string | null {
  const timezoneFailure = timezoneValidationFailure(options.timezone);
  if (timezoneFailure !== null && !timezoneFailure.ok) return timezoneFailure.reason;
  if (parser === "auto" || typeof parser === "string" || "epoch" in parser) return null;
  return exactFormatConfigurationError(parser.format, options);
}

export function parseTemporal(
  value: unknown,
  parser: TemporalParserSpec,
  options: TemporalParseOptions = {},
): TemporalParseResult {
  const timezoneFailure = timezoneValidationFailure(options.timezone);
  if (timezoneFailure !== null) return timezoneFailure;
  if (value instanceof Date) {
    const epochMs = value.getTime();
    return Number.isFinite(epochMs)
      ? { ok: true, epochMs, kind: "datetime", precision: "millisecond" }
      : temporalParseFailure("invalid Date value");
  }
  if (typeof parser === "object" && "epoch" in parser) {
    return parseEpoch(value, parser.epoch);
  }
  if (typeof value !== "string" || value.trim() !== value)
    return temporalParseFailure("expected an exact temporal string");
  if (typeof parser === "object") return parseExactFormat(value, parser.format, options);
  if (parser === "iso") return parseISO(value, options);
  if (parser === "md") return parseMonthDay(value, options);
  if (parser === "year" || parser === "ym" || parser === "my" || parser === "yq") {
    return parsePeriod(value, parser, options);
  }
  return parseOrdered(value, parser, options);
}

function parseEpoch(value: unknown, unit: "seconds" | "milliseconds"): TemporalParseResult {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && value.trim() === "")
  ) {
    return temporalParseFailure(`expected epoch ${unit}`);
  }
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return temporalParseFailure(`expected finite epoch ${unit}`);
  const epochMs = unit === "seconds" ? numeric * 1000 : numeric;
  return Number.isFinite(new Date(epochMs).getTime())
    ? { ok: true, epochMs, kind: "datetime", precision: "millisecond" }
    : temporalParseFailure("instant is outside the supported range");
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
