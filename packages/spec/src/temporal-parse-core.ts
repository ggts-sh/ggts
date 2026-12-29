/**
 * Temporal parse foundation: public types/schema, calendar parts→epoch conversion,
 * timezone validation, and shared Temporal implementation.
 *
 * Engines: temporal-parse-format.ts (exact format), temporal-parse.ts (named parsers + dispatcher).
 * Facade: temporal.ts.
 *
 * **No static import of `temporal-polyfill` here.** Lean render graphs import this
 * module for ISO/UTC calendar math and config errors without paying the polyfill.
 * Full temporal installs register the polyfill via {@link registerTemporalPolyfill}
 * (`temporal-polyfill.ts` → `ensureTemporalPolyfill`).
 */

import { daysInMonth, finestPrecision, isLeapYear, utcEpochFields } from "./temporal-iso.js";

export { finestPrecision, isLeapYear };

/**
 * Runtime Temporal namespace subset required by spec calendar math and tick
 * alignment. Compatible with native `globalThis.Temporal`, `temporal-polyfill`,
 * and the built-in `Intl.DateTimeFormat` fallback in `temporal-polyfill.ts`.
 */
interface TemporalZonedInstant {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
  readonly offsetNanoseconds: number;
}

export interface TemporalPlainDateTimeDuration {
  readonly years?: number;
  readonly months?: number;
  readonly weeks?: number;
  readonly days?: number;
  readonly hours?: number;
  readonly minutes?: number;
  readonly seconds?: number;
  readonly milliseconds?: number;
}

export interface TemporalPlainDateTime {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
  toZonedDateTime(
    timeZone: string,
    options?: { readonly disambiguation?: TemporalDisambiguation },
  ): { readonly epochMilliseconds: number };
  add(duration: TemporalPlainDateTimeDuration): TemporalPlainDateTime;
}

export type TemporalPlainDateTimeInput =
  | string
  | {
      readonly year: number;
      readonly month: number;
      readonly day: number;
      readonly hour?: number;
      readonly minute?: number;
      readonly second?: number;
      readonly millisecond?: number;
    };

export interface TemporalNamespace {
  readonly Instant: {
    fromEpochMilliseconds(epochMs: number): {
      toZonedDateTimeISO(timeZone: string): TemporalZonedInstant;
    };
  };
  readonly ZonedDateTime: {
    from(input: {
      readonly timeZone: string;
      readonly year: number;
      readonly month: number;
      readonly day: number;
      readonly hour?: number;
      readonly minute?: number;
      readonly second?: number;
      readonly millisecond?: number;
    }): unknown;
  };
  readonly PlainDateTime: {
    from(input: TemporalPlainDateTimeInput): TemporalPlainDateTime;
  };
}

let registeredPolyfill: TemporalNamespace | null = null;

/** Wire `temporal-polyfill` (or a test double). Called from temporal-polyfill.ts. */
export function registerTemporalPolyfill(impl: TemporalNamespace): void {
  registeredPolyfill = impl;
}

export const TEMPORAL_PARSER_NAMES = [
  "iso",
  "year",
  "ym",
  "my",
  "yq",
  "md",
  "ymd",
  "ydm",
  "mdy",
  "myd",
  "dmy",
  "dym",
  "ymd_hm",
  "ymd_hms",
  "ydm_hm",
  "ydm_hms",
  "mdy_hm",
  "mdy_hms",
  "myd_hm",
  "myd_hms",
  "dmy_hm",
  "dmy_hms",
  "dym_hm",
  "dym_hms",
] as const;

export type TemporalParserName = (typeof TEMPORAL_PARSER_NAMES)[number];

/** Portable temporal parser: named engine, exact format, or epoch unit. */
export type TemporalParserSpec =
  | TemporalParserName
  | { readonly format: string }
  | { readonly epoch: "seconds" | "milliseconds" };
/**
 * Temporal precision for position/time scales.
 * - `date` — calendar day (UTC)
 * - `datetime` — full instant
 * - `time` — time-of-day only (`scale_x_time` / `scale_y_time`; portable
 *   numbers are **seconds since midnight**, mapped to epoch ms on 1970-01-01Z)
 */
export type TemporalKind = "date" | "datetime" | "time";

/**
 * What a position scale asks a temporal axis to mean.
 *
 * Wider than {@link TemporalKind} by `"monthDay"`, and deliberately a separate
 * type: `TemporalKind` is also the *result* of parsing a value, and no value
 * ever parses to `"monthDay"` — it is a projection a scale applies afterwards.
 * Keeping them apart lets the compiler hold that line.
 */
export type TemporalScaleKind = TemporalKind | "monthDay";

/**
 * Year that month-day values resolve into (`md` parser, `monthDay` scales).
 *
 * A leap year, so 29 February is representable — `validateParts` rejects it
 * anywhere else. Callers should treat this as opaque: it exists so month-days
 * from different years share one instant, and it is never shown to a reader.
 */
export const MONTH_DAY_REFERENCE_YEAR = 2000;
export type TemporalPrecision =
  | "year"
  | "quarter"
  | "month"
  | "date"
  | "minute"
  | "second"
  | "millisecond";

/**
 * True when the requested scale kind keeps a slice of a fuller temporal value
 * (`time` keeps the clock; `monthDay` keeps the month and day).
 */
export function kindReducesFullValue(kind?: TemporalScaleKind): boolean {
  return kind === "time" || kind === "monthDay";
}

export type TemporalDisambiguation = "compatible" | "earlier" | "later" | "reject";

export interface TemporalParseOptions {
  timezone?: string;
  disambiguation?: TemporalDisambiguation;
}

export type TemporalParseResult =
  | {
      ok: true;
      epochMs: number;
      kind: TemporalKind;
      precision: TemporalPrecision;
    }
  | { ok: false; reason: string };

export class TemporalParseError extends Error {
  readonly parser: TemporalParserSpec;
  readonly value: unknown;

  constructor(parser: TemporalParserSpec, value: unknown, reason: string) {
    super(
      `Could not parse ${JSON.stringify(value)} with temporal parser ${JSON.stringify(parser)}: ${reason}`,
    );
    this.name = "TemporalParseError";
    this.parser = parser;
    this.value = value;
  }
}

/** @internal Shared calendar fields for named and exact-format engines. */
export interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
}

export const DEFAULT_PARTS: Omit<DateParts, "year"> = {
  month: 1,
  day: 1,
  hour: 0,
  minute: 0,
  second: 0,
  millisecond: 0,
};

/** @internal Shared fail result for parse engines and column inference. */
export function temporalParseFailure(reason: string): TemporalParseResult {
  return { ok: false, reason };
}

function validateParts(parts: DateParts): string | null {
  if (!integerInRange(parts.year, 0, 9999)) {
    return "year must be an integer from 0000 through 9999";
  }
  if (!integerInRange(parts.month, 1, 12)) {
    return "month must be from 1 through 12";
  }
  const maxDay = daysInMonth(parts.year, parts.month);
  if (!integerInRange(parts.day, 1, maxDay)) {
    return `day must be from 1 through ${maxDay} for this month`;
  }
  if (!integerInRange(parts.hour, 0, 23)) {
    return "hour must be from 0 through 23";
  }
  if (!integerInRange(parts.minute, 0, 59)) {
    return "minute must be from 0 through 59";
  }
  if (!integerInRange(parts.second, 0, 59)) {
    return "second must be from 0 through 59";
  }
  if (!integerInRange(parts.millisecond, 0, 999)) {
    return "millisecond must be from 0 through 999";
  }
  return null;
}

function integerInRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

function utcEpoch(parts: DateParts): number {
  return utcEpochFields(
    parts.year,
    parts.month,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    parts.millisecond,
  );
}

function parseOffset(offset: string): number | null {
  if (offset === "Z") return 0;
  const match = /^([+-])(\d{2}):?(\d{2})$/.exec(offset);
  if (match === null) return null;
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  if (hours > 23 || minutes > 59) return null;
  const total = (hours * 60 + minutes) * 60_000;
  return match[1] === "+" ? total : -total;
}

/**
 * Native-first Temporal implementation for spec-owned calendar semantics.
 * Returns `globalThis.Temporal` when present, else the polyfill registered via
 * {@link registerTemporalPolyfill}. Throws when neither is available — lean
 * render never reaches this for pure numeric/UTC-ISO identity charts.
 */
export function temporalImplementation(): TemporalNamespace {
  const nativeTemporal = (globalThis as typeof globalThis & { Temporal?: TemporalNamespace })
    .Temporal;
  if (nativeTemporal !== undefined) return nativeTemporal;
  if (registeredPolyfill !== null) return registeredPolyfill;
  throw new Error(
    "Temporal is not available. Import @ggts-sh/core (full) or @ggts-sh/core/temporal, or call ensureTemporalPolyfill() from @ggts-sh/spec.",
  );
}

/** True when native Temporal or a registered polyfill can run calendar ops. */
function hasTemporalImplementation(): boolean {
  if ((globalThis as typeof globalThis & { Temporal?: TemporalNamespace }).Temporal !== undefined) {
    return true;
  }
  return registeredPolyfill !== null;
}

/** Allocation-free UTC aliases — shared across spec and core. */
export const UTC_TIMEZONE_ALIASES: ReadonlySet<string> = /* @__PURE__ */ new Set([
  "UTC",
  "Etc/UTC",
  "Z",
]);

/**
 * null = valid zone; TemporalParseResult = memoized failure for invalid zones.
 * Keyed on the active Temporal implementation identity (matching zoneOffsets) so
 * implementation swaps invalidate stale entries.
 */
let timezoneValidityCache: {
  temporal?: TemporalNamespace;
  byZone: Map<string, TemporalParseResult | null>;
} | null = null;

export function timezoneValidationFailure(
  timezone: string | undefined,
): TemporalParseResult | null {
  if (timezone === undefined || UTC_TIMEZONE_ALIASES.has(timezone)) return null;
  // Do not cache "no Temporal" as zone invalidity — ensureTemporalPolyfill may
  // register later in the same process (tests / late install).
  if (!hasTemporalImplementation()) {
    return temporalParseFailure(
      `timezone ${JSON.stringify(timezone)} requires Temporal: call installTemporal() before the chart renders`,
    );
  }
  const Temporal = temporalImplementation();
  if (timezoneValidityCache === null || timezoneValidityCache.temporal !== Temporal) {
    timezoneValidityCache = { temporal: Temporal, byZone: new Map() };
  }
  const { byZone } = timezoneValidityCache;
  const cached = byZone.get(timezone);
  if (cached !== undefined) return cached;

  let valid = true;
  try {
    Temporal.ZonedDateTime.from({
      timeZone: timezone,
      year: 2000,
      month: 1,
      day: 1,
      hour: 12,
    });
  } catch {
    valid = false;
  }
  if (byZone.size >= 64) {
    const oldest = byZone.keys().next().value;
    if (oldest !== undefined) byZone.delete(oldest);
  }
  const result = valid
    ? null
    : temporalParseFailure(`invalid or unsupported timezone ${JSON.stringify(timezone)}`);
  byZone.set(timezone, result);
  return result;
}

const DAY_MS = 86_400_000;
const BLOCK_MS = 4 * DAY_MS;

/**
 * The offset of a zone from one instant to another, or null if it changes between them.
 *
 * A look at each day finds every change: in all zone data, two changes that cancel are almost
 * 4 days apart or more (Freetown, 1939). `getTimeZoneTransition` is no option, because the polyfill can miss
 * two changes within 2 weeks, and a page can install it as the global Temporal.
 */
function constantOffset(timezone: string, from: number, to: number): number | null {
  const { Instant } = temporalImplementation();
  const offsetAt = (epochMs: number) =>
    Instant.fromEpochMilliseconds(epochMs).toZonedDateTimeISO(timezone).offsetNanoseconds;
  const offset = offsetAt(from);
  for (let day = from + DAY_MS; day <= to; day += DAY_MS) if (offsetAt(day) !== offset) return null;
  return offset / 1_000_000;
}

type BlockOffsets = Map<number, number | null | undefined>;

/**
 * Offsets of the last zones, one for each block of local days. `null`: the offset changes near the
 * block, so Temporal must decide for each cell.
 */
let zoneOffsets: { temporal?: TemporalNamespace; byZone: Map<string, BlockOffsets> } | null = null;

function offsetsOf(timezone: string): BlockOffsets {
  const temporal = temporalImplementation();
  if (zoneOffsets === null || zoneOffsets.temporal !== temporal) {
    zoneOffsets = { temporal, byZone: new Map() };
  }
  const { byZone } = zoneOffsets;
  let byBlock = byZone.get(timezone);
  if (byBlock === undefined) {
    if (byZone.size >= 8) byZone.clear();
    byZone.set(timezone, (byBlock = new Map()));
  }
  return byBlock;
}

/**
 * The UTC offset of a local time if no change of the offset is within a day of its block, else
 * null. No offset reaches a day, so then the local time has exactly one instant.
 * The search waits for the second cell of a block, so sparse dates pay nothing for it.
 */
function onlyOffset(local: number, timezone: string): number | null {
  const byBlock = offsetsOf(timezone);
  const block = Math.floor(local / BLOCK_MS);
  const known = byBlock.get(block);
  if (known !== undefined) return known;
  if (!byBlock.has(block)) {
    byBlock.set(block, undefined);
    return null;
  }
  const start = block * BLOCK_MS;
  const offset = constantOffset(timezone, start - DAY_MS, start + BLOCK_MS + DAY_MS);
  byBlock.set(block, offset);
  return offset;
}

export function partsToEpoch(
  parts: DateParts,
  options: TemporalParseOptions,
  offset: string | undefined,
  kind: TemporalKind,
): TemporalParseResult {
  const invalid = validateParts(parts);
  if (invalid !== null) return temporalParseFailure(invalid);

  if (offset !== undefined) {
    const offsetMs = parseOffset(offset);
    if (offsetMs === null) return temporalParseFailure("invalid UTC offset");
    const epochMs = utcEpoch(parts) - offsetMs;
    return Number.isFinite(epochMs)
      ? { ok: true, epochMs, kind: "datetime", precision: "second" }
      : temporalParseFailure("instant is outside the supported range");
  }

  // Calendar dates are timezone-free values. Keep them on UTC calendar
  // boundaries so ticks preserve their represented date.
  const timezone = kind === "date" || kind === "time" ? "UTC" : (options.timezone ?? "UTC");
  if (UTC_TIMEZONE_ALIASES.has(timezone)) {
    const epochMs = utcEpoch(parts);
    return Number.isFinite(epochMs)
      ? { ok: true, epochMs, kind: "date", precision: "date" }
      : temporalParseFailure("instant is outside the supported range");
  }

  try {
    const local = utcEpoch(parts);
    const zoneOffset = onlyOffset(local, timezone);
    if (zoneOffset !== null) {
      return { ok: true, epochMs: local - zoneOffset, kind: "datetime", precision: "millisecond" };
    }
    const Temporal = temporalImplementation();
    const plain = Temporal.PlainDateTime.from(parts);
    const zoned = plain.toZonedDateTime(timezone, {
      disambiguation: options.disambiguation ?? "reject",
    });
    const epochMs = zoned.epochMilliseconds;
    return Number.isFinite(epochMs)
      ? { ok: true, epochMs, kind: "datetime", precision: "millisecond" }
      : temporalParseFailure("instant is outside the supported range");
  } catch (error) {
    return temporalParseFailure(
      error instanceof Error ? error.message : "invalid timezone or local time",
    );
  }
}

export function withMetadata(
  result: TemporalParseResult,
  kind: TemporalKind,
  precision: TemporalPrecision,
): TemporalParseResult {
  return result.ok ? { ok: true, epochMs: result.epochMs, kind, precision } : result;
}
