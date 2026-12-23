/**
 * Numeric label format strings for `scales.*.labels` (documented d3-format subset).
 *
 *   "d"     integer (rounded)
 *   ",d"    integer with thousands grouping
 *   ".2f"   fixed decimals
 *   ",.2f"  fixed decimals with grouping
 *   ".0%"   percent
 *   "~s" / "s"  SI prefix
 *
 * Unknown format strings fall back to default formatting and report `ok: false`.
 */
import { formatEnUS, formatEnUSMaxDecimals } from "./format-en-us.js";

const NUMERIC_FORMAT_RE = /^(,)?(?:\.(\d+))?(~)?([dfs%])$/;

const SI_PREFIXES: [number, string][] = [
  [1e12, "T"],
  [1e9, "G"],
  [1e6, "M"],
  [1e3, "k"],
  [1, ""],
  [1e-3, "m"],
  [1e-6, "µ"],
  [1e-9, "n"],
];

const MAX_NUMBER_FORMAT_CACHE_ENTRIES = 64;
const NUMBER_FORMAT_CACHE = new Map<string, Intl.NumberFormat>();

function cachedNumberFormat(
  locale: string,
  minimumFractionDigits: number,
  maximumFractionDigits: number,
  useGrouping: boolean,
  style: "decimal" | "percent",
): Intl.NumberFormat {
  const key = JSON.stringify([
    locale,
    minimumFractionDigits,
    maximumFractionDigits,
    useGrouping,
    style,
  ]);
  const cached = NUMBER_FORMAT_CACHE.get(key);
  if (cached !== undefined) {
    NUMBER_FORMAT_CACHE.delete(key);
    NUMBER_FORMAT_CACHE.set(key, cached);
    return cached;
  }
  const formatter = new Intl.NumberFormat(locale, {
    minimumFractionDigits,
    maximumFractionDigits,
    useGrouping,
    style,
  });
  if (NUMBER_FORMAT_CACHE.size >= MAX_NUMBER_FORMAT_CACHE_ENTRIES) {
    const oldest = NUMBER_FORMAT_CACHE.keys().next().value;
    if (oldest !== undefined) NUMBER_FORMAT_CACHE.delete(oldest);
  }
  NUMBER_FORMAT_CACHE.set(key, formatter);
  return formatter;
}

export function formatNumeric(
  v: number,
  decimals: number,
  useGrouping: boolean,
  locale: string,
): string {
  if (locale === "en-US") return formatEnUS(v, decimals, useGrouping);
  return cachedNumberFormat(locale, decimals, decimals, useGrouping, "decimal").format(v);
}

export function formatNumericMaxDecimals(
  v: number,
  maxDecimals: number,
  useGrouping: boolean,
  locale: string,
): string {
  if (locale === "en-US") return formatEnUSMaxDecimals(v, maxDecimals, useGrouping);
  return cachedNumberFormat(locale, 0, maxDecimals, useGrouping, "decimal").format(v);
}

export function formatNumericPercent(
  v: number,
  decimals: number,
  useGrouping: boolean,
  locale: string,
): string {
  if (locale === "en-US") return `${formatEnUS(v * 100, decimals, useGrouping)}%`;
  return cachedNumberFormat(locale, decimals, decimals, useGrouping, "percent").format(v);
}

export function formatNumericExponential(v: number, decimals: number, locale: string): string {
  const exponential = v.toExponential(decimals);
  if (locale === "en-US") return exponential;
  const exponentAt = exponential.indexOf("e");
  const mantissa = Number(exponential.slice(0, exponentAt));
  return formatNumeric(mantissa, decimals, false, locale) + exponential.slice(exponentAt);
}

function trimZeros(s: string): string {
  return s.includes(".") ? s.replace(/\.?0+$/, "") : s;
}

function siFormat(v: number, tilde: boolean, precision: number, locale: string): string {
  if (v === 0) return "0";
  const abs = Math.abs(v);
  let scale = 1;
  let prefix = "";
  for (const [factor, p] of SI_PREFIXES) {
    if (abs >= factor) {
      scale = factor;
      prefix = p;
      break;
    }
  }
  const scaled = v / scale;
  const digits = Math.min(
    20,
    Math.max(0, precision - 1 - Math.floor(Math.log10(Math.abs(scaled)))),
  );
  if (locale !== "en-US") {
    const formatted = tilde
      ? formatNumericMaxDecimals(scaled, digits, false, locale)
      : formatNumeric(scaled, digits, false, locale);
    return formatted + prefix;
  }
  const fixed = scaled.toFixed(digits);
  return (tilde ? trimZeros(fixed) : fixed) + prefix;
}

export interface NumberFormatter {
  /** False when the format string was not recognized (fallback in effect). */
  ok: boolean;
  format(v: number): string;
}

/** Compile a numeric label format string (subset documented above). */
export function numberFormatter(spec: string, locale = "en-US"): NumberFormatter {
  const match = NUMERIC_FORMAT_RE.exec(spec);
  if (match === null) {
    return { ok: false, format: String };
  }
  const grouped = match[1] === ",";
  const decimals = match[2] === undefined ? undefined : Number(match[2]);
  const tilde = match[3] === "~";
  const type = match[4]!;
  const formatFixed = (v: number, digits: number) => formatNumeric(v, digits, grouped, locale);
  switch (type) {
    case "d":
      return {
        ok: true,
        format: (v) => (Number.isFinite(v) ? formatFixed(Math.round(v), 0) : String(v)),
      };
    case "f": {
      const digits = decimals ?? 2;
      return { ok: true, format: (v) => (Number.isFinite(v) ? formatFixed(v, digits) : String(v)) };
    }
    case "%": {
      const digits = decimals ?? 0;
      return {
        ok: true,
        format: (v) =>
          Number.isFinite(v) ? formatNumericPercent(v, digits, grouped, locale) : String(v),
      };
    }
    default: // "s"
      return {
        ok: true,
        format: (v) => (Number.isFinite(v) ? siFormat(v, tilde, decimals ?? 3, locale) : String(v)),
      };
  }
}
