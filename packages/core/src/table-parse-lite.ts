/**
 * Lean (polyfill-free) column parsing and cache-key helpers for core.
 *
 * Delegates classification and materialization to `parseLeanTemporalColumn`
 * from `@ggts-sh/spec/temporal-core` (also used directly by detached position
 * parsing and lean color/style column parsing).
 */
import type { TemporalParserSpec } from "@ggts-sh/spec";

import {
  UTC_TIMEZONE_ALIASES,
  canonicalTemporalParserKey,
  parseLeanTemporalColumn,
} from "@ggts-sh/spec/temporal-core";

import { quantitativeCellValue } from "./table-coerce.js";
import { getTemporalRuntime, temporalRuntimeGeneration } from "./temporal-runtime.js";
import type { CellValue, FieldType, ParsedColumnOptions, ParsedColumnView } from "./table-types.js";

interface LiteParsedColumn {
  decision: ParsedColumnView["decision"];
  semantic: Float64Array;
  valid: Uint8Array;
  fieldType: FieldType;
}

function parsedOptionsKey(options: ParsedColumnOptions): string {
  return [
    options.timezone ?? "UTC",
    options.disambiguation ?? "reject",
    options.failurePolicy ?? "error",
    options.inferTemporal === false ? "numeric-only" : "infer-temporal",
  ].join("|");
}

function parserKeyPart(parser: TemporalParserSpec | "auto"): string {
  if (parser === "auto") return "auto";
  const runtime = getTemporalRuntime();
  return runtime === null ? canonicalTemporalParserKey(parser) : runtime.parserKey(parser);
}

function parsedRequestKey(
  parser: TemporalParserSpec | "auto",
  options: ParsedColumnOptions,
): string {
  // Include runtime generation so lite→full and runtime swaps invalidate caches.
  return `${parserKeyPart(parser)}|rt${String(temporalRuntimeGeneration())}|${parsedOptionsKey(options)}`;
}

function isLeanUnsupportedTimezone(options: Pick<ParsedColumnOptions, "timezone">): boolean {
  return options.timezone !== undefined && !UTC_TIMEZONE_ALIASES.has(options.timezone);
}

function explicitParserRequiresRuntimeError(parser: TemporalParserSpec): Error {
  return new Error(
    `Explicit temporal parser ${JSON.stringify(parser)} requires @ggts-sh/core (full) or @ggts-sh/core/temporal.`,
  );
}

function assertLeanAutoOptions(options: Pick<ParsedColumnOptions, "timezone">): void {
  if (isLeanUnsupportedTimezone(options)) {
    throw new Error(
      `Timezone ${JSON.stringify(options.timezone)} requires @ggts-sh/core (full) or @ggts-sh/core/temporal.`,
    );
  }
}

function nominalLiteDecision(
  parserKey: string,
  nonNullCount: number,
  failedCount = 0,
): ParsedColumnView["decision"] {
  return {
    status: "nominal",
    parser: null,
    parserKey,
    kind: null,
    precision: null,
    evidence: [],
    nonNullCount,
    validatedCount: 0,
    failedCount,
    candidates: [],
  };
}

/**
 * Single-pass strict quantitative coercion for `inferTemporal: false` and
 * `forcedNonTemporal` position columns (numbers, Dates, numeric strings).
 */
function parseNumericOnlyColumn(raw: readonly CellValue[]): LiteParsedColumn {
  const semantic = new Float64Array(raw.length);
  const valid = new Uint8Array(raw.length);
  let nonNullCount = 0;
  let allQuantitative = true;
  for (let index = 0; index < raw.length; index++) {
    const value = raw[index]!;
    const num = quantitativeCellValue(value);
    semantic[index] = num;
    const finite = Number.isFinite(num);
    if (value !== null && value !== undefined) {
      nonNullCount++;
      if (!finite) allQuantitative = false;
    }
    if (finite) valid[index] = 1;
  }
  return {
    decision: nominalLiteDecision("lite:numeric-only", nonNullCount),
    semantic,
    valid,
    fieldType: allQuantitative ? "quantitative" : "nominal",
  };
}

/** Polyfill-free auto parse for the lean render entry (callers handle `inferTemporal: false`). */
function parseLiteColumn(
  raw: readonly CellValue[],
  parser: TemporalParserSpec | "auto",
  options: ParsedColumnOptions,
): LiteParsedColumn {
  if (parser !== "auto") throw explicitParserRequiresRuntimeError(parser);
  assertLeanAutoOptions(options);
  const lean = parseLeanTemporalColumn(raw);
  return {
    decision: lean.decision,
    semantic: lean.semantic,
    valid: lean.valid,
    fieldType: lean.fieldType,
  };
}

/**
 * Nominal `auto` semantics for a column the full temporal runtime ruled out as
 * temporal. Uses the shared single-pass lean classifier so full and lean builds
 * agree and report proven field type without a second walk.
 */
function nominalColumnSemantic(raw: readonly CellValue[]): {
  semantic: Float64Array;
  valid: Uint8Array;
  fieldType: FieldType | null;
} {
  const lean = parseLeanTemporalColumn(raw);
  return {
    semantic: lean.semantic,
    valid: lean.valid,
    fieldType: lean.nominalShape === null ? null : lean.fieldType,
  };
}

export {
  assertLeanAutoOptions,
  explicitParserRequiresRuntimeError,
  isLeanUnsupportedTimezone,
  nominalColumnSemantic,
  nominalLiteDecision,
  parseLiteColumn,
  parseNumericOnlyColumn,
  parsedOptionsKey,
  parsedRequestKey,
  parserKeyPart,
};
