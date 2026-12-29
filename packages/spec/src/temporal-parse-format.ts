/**
 * Exact-format temporal engine: closed strftime-style compile cache + parse.
 * Used by parseTemporal via temporal-parse.ts.
 * Foundation: temporal-parse-core.ts. Grammar: temporal-parser-config.ts.
 */
import {
  partsToEpoch,
  temporalParseFailure,
  withMetadata,
  type DateParts,
  type TemporalKind,
  type TemporalParseOptions,
  type TemporalParseResult,
  type TemporalPrecision,
} from "./temporal-parse-core.js";
import { scanExactFormat, validateExactFormatTokenSet } from "./temporal-parser-config.js";

function escapeRegex(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Compile-time exact-format artifacts only (pattern + capture tokens, or a
 * format-level failure). Shared across scalar parseTemporal, column parsing,
 * and helpers so a column of n values with the same format pays one compile.
 *
 * Only pre-match failures are cached (length, trailing %, unsupported /
 * duplicate tokens). Post-match semantic rules (%Y required, %m+%q, clock
 * completeness) stay value-driven.
 */
type CompiledExactFormat =
  | { ok: true; tokens: readonly string[]; regex: RegExp }
  | { ok: false; reason: string };

/** Cap retained formats so adversarial/churned author strings cannot grow unbounded. */
const EXACT_FORMAT_CACHE_MAX = 256;
const EXACT_FORMAT_CACHE = /* @__PURE__ */ new Map<string, CompiledExactFormat>();

function compileExactFormat(format: string): CompiledExactFormat {
  // Length failures must not touch the cache: keys would retain arbitrary
  // user strings (including multi-MB rejects) for process lifetime (#451).
  if (format.length === 0 || format.length > 128) {
    return {
      ok: false,
      reason: "format length must be from 1 through 128 characters",
    };
  }

  const cached = EXACT_FORMAT_CACHE.get(format);
  if (cached !== undefined) {
    // Refresh LRU order (Map iterates in insertion order).
    EXACT_FORMAT_CACHE.delete(format);
    EXACT_FORMAT_CACHE.set(format, cached);
    return cached;
  }

  let pattern = "^";
  const scanned = scanExactFormat(
    format,
    (char) => {
      pattern += char === "%" ? "%" : escapeRegex(char);
    },
    (_token, tokenPattern) => {
      pattern += tokenPattern;
    },
  );
  const compiled: CompiledExactFormat = scanned.ok
    ? { ok: true, tokens: scanned.tokens, regex: new RegExp(`${pattern}$`) }
    : scanned;

  if (EXACT_FORMAT_CACHE.size >= EXACT_FORMAT_CACHE_MAX) {
    const oldest = EXACT_FORMAT_CACHE.keys().next().value;
    if (oldest !== undefined) EXACT_FORMAT_CACHE.delete(oldest);
  }
  EXACT_FORMAT_CACHE.set(format, compiled);
  return compiled;
}

export function parseExactFormat(
  value: string,
  format: string,
  options: TemporalParseOptions,
): TemporalParseResult {
  const compiled = compileExactFormat(format);
  if (!compiled.ok) return temporalParseFailure(compiled.reason);
  const match = compiled.regex.exec(value);
  if (match === null) return temporalParseFailure("value does not match the exact format");
  const values = exactFormatValues(compiled.tokens, match);
  const validationError = validateExactFormatTokenSet((token) => values[token] !== undefined);
  if (validationError !== null) return temporalParseFailure(validationError);
  const hasClockTime = [values["H"], values["M"], values["S"], values["L"]].some(
    (part) => part !== undefined,
  );
  const parts: DateParts = {
    year: Number(values["Y"]),
    month: values["q"] === undefined ? Number(values["m"] ?? 1) : (Number(values["q"]) - 1) * 3 + 1,
    day: Number(values["d"] ?? 1),
    hour: Number(values["H"] ?? 0),
    minute: Number(values["M"] ?? 0),
    second: Number(values["S"] ?? 0),
    millisecond: Number((values["L"] ?? "0").padEnd(3, "0")),
  };
  const precision = exactFormatPrecision(values, hasClockTime);
  const kind: TemporalKind = hasClockTime || values["z"] !== undefined ? "datetime" : "date";
  return withMetadata(partsToEpoch(parts, options, values["z"], kind), kind, precision);
}

function exactFormatValues(
  tokens: readonly string[],
  match: RegExpExecArray,
): Record<string, string> {
  const values: Record<string, string> = {};
  for (let index = 0; index < tokens.length; index++) {
    values[tokens[index]!] = match[index + 1]!;
  }
  return values;
}

function exactFormatPrecision(
  values: Record<string, string>,
  hasClockTime: boolean,
): TemporalPrecision {
  let precision: TemporalPrecision = "year";
  if (values["m"] !== undefined) precision = "month";
  if (values["q"] !== undefined) precision = "quarter";
  if (values["d"] !== undefined) precision = "date";
  if (hasClockTime) precision = "minute";
  if (values["S"] !== undefined) precision = "second";
  if (values["L"] !== undefined) precision = "millisecond";
  return precision;
}
