/**
 * Built-in `Intl.DateTimeFormat`-backed Temporal fallback.
 *
 * Implements the minimal `TemporalNamespace` subset used by `@ggts-sh/spec`
 * (IANA/offset civil<->epoch conversion, DST disambiguation, and civil calendar
 * stepping) without pulling the external `temporal-polyfill` package.
 *
 * Lean chart graphs (`@ggts-sh/core/render` + `@ggts-sh/spec/portable`) never
 * import this file — identity / numeric charts skip even this resolver. Full
 * temporal paths call {@link ensureTemporalPolyfill} (via `installTemporal` /
 * agent `validate()`) before parsing non-UTC zones when `globalThis.Temporal`
 * is absent.
 *
 * Lifecycle (Hadley lesson 13; meanings in CONTRIBUTING.md): tags collected
 * into lifecycle.json by scripts/gen-lifecycle.ts.
 */
// @lifecycle-default experimental
import { registerTemporalBoundResolver } from "./scale-temporal-config.js";
import { parseTemporalBoundForConfig } from "./scale-temporal-rules.js";
import { daysInMonth, parseUtcOffsetMs, utcEpochFields } from "./temporal-iso.js";
import {
  registerTemporalPolyfill,
  type DateParts,
  type TemporalDisambiguation,
  type TemporalNamespace,
  type TemporalPlainDateTime,
  type TemporalPlainDateTimeDuration,
  type TemporalPlainDateTimeInput,
} from "./temporal-parse-core.js";

const DAY_MS = 86_400_000;
const MAX_EPOCH_MS = 8_640_000_000_000_000;
const PROBE_MS = 30 * 3_600_000;
const YEAR_1000_MS = Date.UTC(1000, 0, 1);
const ISO_PLAIN_RE =
  /^([+-]\d{6}|\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?)?$/;

function parseFixedTz(tz: string): number | null {
  if (tz === "UTC" || tz === "Etc/UTC" || tz === "Etc/GMT" || tz === "GMT") return 0;
  return parseUtcOffsetMs(tz);
}

const fmtCache = /* @__PURE__ */ new Map<string, Intl.DateTimeFormat>();
const eraFmtCache = /* @__PURE__ */ new Map<string, Intl.DateTimeFormat>();

function getFormatter(tz: string, withEra: boolean): Intl.DateTimeFormat {
  const cache = withEra ? eraFmtCache : fmtCache;
  let fmt = cache.get(tz);
  if (fmt === undefined) {
    if (cache.size >= 64) cache.clear();
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      ...(withEra ? { era: "short" as const } : {}),
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    cache.set(tz, fmt);
  }
  return fmt;
}

function twoDigits(text: string, index: number): number {
  return (text.codePointAt(index)! - 48) * 10 + (text.codePointAt(index + 1)! - 48);
}

function instantToParts(epochMs: number, tz: string): DateParts {
  const fixed = parseFixedTz(tz);
  if (fixed !== null) {
    const shifted = epochMs + fixed;
    if (Math.abs(shifted) > MAX_EPOCH_MS) {
      throw new RangeError("Instant offset shifted outside supported Date range");
    }
    const date = new Date(shifted);
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      second: date.getUTCSeconds(),
      millisecond: date.getUTCMilliseconds(),
    };
  }
  const millisecond = ((epochMs % 1000) + 1000) % 1000;
  const secFloor = epochMs - millisecond;
  if (secFloor >= YEAR_1000_MS) {
    const text = getFormatter(tz, false).format(new Date(secFloor));
    if (text.length === 20 && text[2] === "/" && text[5] === "/" && text[10] === ",") {
      return {
        month: twoDigits(text, 0),
        day: twoDigits(text, 3),
        year: twoDigits(text, 6) * 100 + twoDigits(text, 8),
        hour: twoDigits(text, 12) % 24,
        minute: twoDigits(text, 15),
        second: twoDigits(text, 18),
        millisecond,
      };
    }
  }
  let year = 0;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;
  let isBc = false;
  for (const part of getFormatter(tz, true).formatToParts(new Date(secFloor))) {
    if (part.type === "year") year = Number(part.value);
    else if (part.type === "era") isBc = part.value.startsWith("B");
    else if (part.type === "month") month = Number(part.value);
    else if (part.type === "day") day = Number(part.value);
    else if (part.type === "hour") hour = Number(part.value) % 24;
    else if (part.type === "minute") minute = Number(part.value);
    else if (part.type === "second") second = Number(part.value);
  }
  if (isBc) year = 1 - year;
  return { year, month, day, hour, minute, second, millisecond };
}

function offsetMsFromParts(parts: DateParts, epochMs: number): number {
  const offset =
    utcEpochFields(
      parts.year,
      parts.month,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
      parts.millisecond,
    ) - epochMs;
  return offset === 0 ? 0 : offset;
}

function offsetMsAt(epochMs: number, tz: string): number {
  const fixed = parseFixedTz(tz);
  if (fixed !== null) return fixed;
  return offsetMsFromParts(instantToParts(epochMs, tz), epochMs);
}

function civilToEpochMs(
  parts: DateParts,
  tz: string,
  disambiguation: TemporalDisambiguation,
): number {
  const local = utcEpochFields(
    parts.year,
    parts.month,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    parts.millisecond,
  );
  const fixed = parseFixedTz(tz);
  if (fixed !== null) return local - fixed;

  const off0 = offsetMsAt(local, tz);
  const guess = local - off0;
  const offGuess = offsetMsAt(guess, tz);
  const offBefore = offsetMsAt(guess - PROBE_MS, tz);
  const offAfter = offsetMsAt(guess + PROBE_MS, tz);
  if (offBefore === offAfter && offBefore === offGuess && offGuess === off0) return guess;

  const candidateBefore = local - offBefore;
  const candidateAfter = local - offAfter;
  const matchBefore = offsetMsAt(candidateBefore, tz) === offBefore;
  const matchAfter = offsetMsAt(candidateAfter, tz) === offAfter;

  if (matchBefore && matchAfter) {
    if (candidateBefore === candidateAfter) return candidateBefore;
    if (disambiguation === "reject") throw new RangeError(`Ambiguous local time in ${tz}`);
    return disambiguation === "later"
      ? Math.max(candidateBefore, candidateAfter)
      : Math.min(candidateBefore, candidateAfter);
  }
  if (matchBefore) return candidateBefore;
  if (matchAfter) return candidateAfter;

  if (disambiguation === "reject") throw new RangeError(`Non-existent local time in ${tz}`);
  return disambiguation === "earlier" ? local - offAfter : local - offBefore;
}

function clampInt(value: number, min: number, max: number): number {
  const truncated = Math.trunc(value);
  if (!Number.isFinite(truncated)) throw new RangeError("Invalid PlainDateTime field");
  return Math.min(max, Math.max(min, truncated));
}

function parsePlainString(input: string): DateParts {
  const match = ISO_PLAIN_RE.exec(input);
  if (match === null) throw new RangeError(`Invalid PlainDateTime string: ${input}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4] ?? 0);
  const minute = Number(match[5] ?? 0);
  const rawSecond = Number(match[6] ?? 0);
  const second = rawSecond === 60 ? 59 : rawSecond;
  const frac = match[7];
  const millisecond = frac === undefined ? 0 : Number(frac.slice(0, 3).padEnd(3, "0"));
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(year, month) ||
    hour > 23 ||
    minute > 59 ||
    rawSecond > 60
  ) {
    throw new RangeError(`Out-of-range PlainDateTime string: ${input}`);
  }
  return { year, month, day, hour, minute, second, millisecond };
}

function toDateParts(input: TemporalPlainDateTimeInput): DateParts {
  if (typeof input === "string") return parsePlainString(input);
  const year = Math.trunc(input.year);
  if (!Number.isFinite(year)) throw new RangeError("Invalid PlainDateTime year");
  const month = clampInt(input.month, 1, 12);
  const day = clampInt(input.day, 1, daysInMonth(year, month));
  return {
    year,
    month,
    day,
    hour: clampInt(input.hour ?? 0, 0, 23),
    minute: clampInt(input.minute ?? 0, 0, 59),
    second: clampInt(input.second ?? 0, 0, 59),
    millisecond: clampInt(input.millisecond ?? 0, 0, 999),
  };
}

function makePlainDateTime(parts: DateParts): TemporalPlainDateTime {
  return {
    ...parts,
    toZonedDateTime(timeZone, options) {
      return {
        epochMilliseconds: civilToEpochMs(parts, timeZone, options?.disambiguation ?? "compatible"),
      };
    },
    add(duration: TemporalPlainDateTimeDuration) {
      let { year, month, day, hour, minute, second, millisecond } = parts;
      if ((duration.years ?? 0) !== 0 || (duration.months ?? 0) !== 0) {
        const totalMonths =
          year * 12 + (month - 1) + (duration.years ?? 0) * 12 + (duration.months ?? 0);
        year = Math.floor(totalMonths / 12);
        month = (((totalMonths % 12) + 12) % 12) + 1;
        day = Math.min(day, daysInMonth(year, month));
      }
      const deltaMs =
        ((duration.weeks ?? 0) * 7 + (duration.days ?? 0)) * DAY_MS +
        (duration.hours ?? 0) * 3_600_000 +
        (duration.minutes ?? 0) * 60_000 +
        (duration.seconds ?? 0) * 1000 +
        (duration.milliseconds ?? 0);
      if (deltaMs !== 0) {
        const shifted = new Date(
          utcEpochFields(year, month, day, hour, minute, second, millisecond) + deltaMs,
        );
        if (!Number.isFinite(shifted.getTime())) {
          throw new RangeError("PlainDateTime.add produced out-of-range instant");
        }
        year = shifted.getUTCFullYear();
        month = shifted.getUTCMonth() + 1;
        day = shifted.getUTCDate();
        hour = shifted.getUTCHours();
        minute = shifted.getUTCMinutes();
        second = shifted.getUTCSeconds();
        millisecond = shifted.getUTCMilliseconds();
      }
      return makePlainDateTime({ year, month, day, hour, minute, second, millisecond });
    },
  };
}

const IntlTemporal: TemporalNamespace = {
  Instant: {
    fromEpochMilliseconds(epochMs: number) {
      if (!Number.isFinite(epochMs) || Math.abs(epochMs) > MAX_EPOCH_MS) {
        throw new RangeError("Invalid epochMilliseconds");
      }
      return {
        toZonedDateTimeISO(timeZone: string) {
          const fixed = parseFixedTz(timeZone);
          const parts = instantToParts(epochMs, timeZone);
          const offsetMs = fixed ?? offsetMsFromParts(parts, epochMs);
          return { ...parts, offsetNanoseconds: offsetMs * 1_000_000 };
        },
      };
    },
  },
  ZonedDateTime: {
    from(input) {
      if (parseFixedTz(input.timeZone) === null) getFormatter(input.timeZone, false);
      return {};
    },
  },
  PlainDateTime: {
    from(input) {
      return makePlainDateTime(toDateParts(input));
    },
  },
};

let ensured = false;

/** Register the built-in `Intl.DateTimeFormat` Temporal fallback when native `globalThis.Temporal` is absent. Idempotent. */
export function ensureTemporalPolyfill(): void {
  if (ensured) return;
  ensured = true;
  registerTemporalPolyfill(IntlTemporal);
  registerTemporalBoundResolver(
    (value, setup) => parseTemporalBoundForConfig(value, setup)?.epochMs ?? null,
  );
}

// Side-effect for direct importers of this module (tests / explicit installs).
ensureTemporalPolyfill();
