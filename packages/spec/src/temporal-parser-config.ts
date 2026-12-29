/**
 * Lightweight temporal parser configuration validation (timezone + exact-format
 * token grammar) shared by lean preflights and exact-format compilation.
 *
 * Kept free of `temporal-parse.ts`, `temporal-parse-format.ts`, and regex
 * compilation so lean numeric render graphs validate timezone/format configs
 * without loading named or exact-format parse engines.
 */
import {
  timezoneValidationFailure,
  type TemporalParseOptions,
  type TemporalParserSpec,
} from "./temporal-parse-core.js";

/** Supported strftime-style tokens and their capture patterns. */
const FORMAT_TOKEN_PATTERNS: Readonly<Record<string, string>> = {
  Y: "(\\d{4})",
  m: "(\\d{1,2})",
  d: "(\\d{1,2})",
  H: "(\\d{2})",
  M: "(\\d{2})",
  S: "(\\d{2})",
  L: "(\\d{1,3})",
  z: "(Z|[+-]\\d{2}:?\\d{2})",
  q: "([1-4])",
};

/** @internal Result of scanning an exact-format template for syntax errors and tokens. */
export type ScannedExactFormat =
  | { ok: true; tokens: readonly string[] }
  | { ok: false; reason: string };

/** @internal Scan exact-format tokens and optionally invoke `onLiteral`/`onToken` for regex building. */
export function scanExactFormat(
  format: string,
  onLiteral?: (char: string) => void,
  onToken?: (token: string, pattern: string) => void,
): ScannedExactFormat {
  if (format.length === 0 || format.length > 128) {
    return {
      ok: false,
      reason: "format length must be from 1 through 128 characters",
    };
  }
  const tokens: string[] = [];
  for (let index = 0; index < format.length; index++) {
    const char = format[index]!;
    if (char !== "%") {
      onLiteral?.(char);
      continue;
    }
    const token = format[++index];
    if (token === undefined) {
      return { ok: false, reason: "format cannot end with %" };
    }
    if (token === "%") {
      onLiteral?.("%");
      continue;
    }
    const tokenPattern = FORMAT_TOKEN_PATTERNS[token];
    if (tokenPattern === undefined) {
      return { ok: false, reason: `unsupported format token %${token}` };
    }
    if (tokens.includes(token)) {
      return { ok: false, reason: `duplicate semantic format token %${token}` };
    }
    tokens.push(token);
    if (tokens.length > 32) {
      return { ok: false, reason: "format may contain at most 32 semantic tokens" };
    }
    onToken?.(token, tokenPattern);
  }
  return { ok: true, tokens };
}

/** @internal Semantic combination rules for exact-format token sets. */
export function validateExactFormatTokenSet(has: (token: string) => boolean): string | null {
  if (!has("Y")) return "exact formats require %Y";
  if (has("m") && has("q")) {
    return "exact formats cannot contain both %m and %q";
  }
  const hasClockTime = has("H") || has("M") || has("S") || has("L");
  if (hasClockTime && (!has("H") || !has("M"))) {
    return "time formats require both %H and %M";
  }
  return null;
}

/** Returns a stable reason when parser options are invalid independent of data. */
export function temporalParserConfigurationError(
  parser: TemporalParserSpec | "auto",
  options: TemporalParseOptions = {},
): string | null {
  const timezoneFailure = timezoneValidationFailure(options.timezone);
  if (timezoneFailure !== null && !timezoneFailure.ok) return timezoneFailure.reason;
  if (parser === "auto" || typeof parser === "string" || "epoch" in parser) return null;
  const scanned = scanExactFormat(parser.format);
  if (!scanned.ok) return scanned.reason;
  return validateExactFormatTokenSet((token) => scanned.tokens.includes(token));
}
