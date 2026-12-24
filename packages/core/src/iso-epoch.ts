/**
 * Polyfill-free ISO-8601 → epoch-ms for lean render paths.
 * Deliberately avoids the global date-string parser (banned by temporal-source-gate).
 */
const ISO_LIKE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(?:Z|([+-])(\d{2}):?(\d{2}))?)?$/;

export function isIsoLikeString(value: string): boolean {
  // isoEpochMs already rejects non-matching shapes, so one regex run suffices
  // (this runs per string cell during column coercion).
  return isoEpochMs(value) !== undefined;
}

/** True when the ISO string carries a clock component (time or datetime). */
export function isoHasClock(value: string): boolean {
  return /[T ]\d{2}:\d{2}/.test(value);
}

const YEARS_400_MS = 146_097 * 86_400_000;

function parseIsoCalendar(match: RegExpExecArray): number | undefined {
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return undefined;
  const hour = match[4] === undefined ? 0 : Number(match[4]);
  const minute = match[5] === undefined ? 0 : Number(match[5]);
  const second = match[6] === undefined ? 0 : Number(match[6]);
  const fractionRaw = match[7] ?? "0";
  const fraction = Number(fractionRaw.padEnd(3, "0").slice(0, 3));
  if (hour > 23 || minute > 59 || second > 59) return undefined;
  // `Date.UTC` reads the years 0 to 99 as 1900 to 1999. The calendar repeats after 400 years.
  const epoch = Date.UTC(year + 400, month - 1, day, hour, minute, second, fraction) - YEARS_400_MS;
  return day > 28 && new Date(epoch).getUTCDate() !== day ? undefined : epoch;
}

function applyIsoOffset(epoch: number, match: RegExpExecArray): number | undefined {
  if (match[8] === undefined) return epoch;
  const sign = match[8] === "+" ? 1 : -1;
  const offH = Number(match[9]);
  const offM = Number(match[10]);
  if (offH > 23 || offM > 59) return undefined;
  return epoch - sign * (offH * 60 + offM) * 60_000;
}

/** Parse common ISO date/datetime strings to UTC epoch ms, or undefined. */
export function isoEpochMs(value: string): number | undefined {
  // Cheap reject before the full regex: YYYY-MM-DD is 10 chars, and the year
  // must start with a digit. Series labels ("s0") and other short strings hit
  // this path on every cell during column coercion.
  if (value.length < 10) return undefined;
  const c0 = value.codePointAt(0);
  if (c0 === undefined || c0 < 48 /* 0 */ || c0 > 57 /* 9 */) return undefined;
  const match = ISO_LIKE.exec(value);
  if (match === null) return undefined;
  const epoch = parseIsoCalendar(match);
  return epoch === undefined ? undefined : applyIsoOffset(epoch, match);
}
