/**
 * Lean (polyfill-free) column parsing for the render entry.
 *
 * Internal seam between the render pipeline and {@link ColumnTable}: the table
 * consumes only the narrow surface below — every lower-level classifier stays
 * module-private.
 */
import type { TemporalParserSpec } from "@ggts-sh/spec";

import { cellsToNumeric, cellsToQuantitative } from "./table-coerce.js";
import { isIsoLikeString, isoHasClock } from "./iso-epoch.js";
import { getTemporalRuntime, temporalRuntimeGeneration } from "./temporal-runtime.js";
import type { CellValue, FieldType, ParsedColumnOptions, ParsedColumnView } from "./table-types.js";

function parsedOptionsKey(options: ParsedColumnOptions): string {
  return [
    options.timezone ?? "UTC",
    options.disambiguation ?? "reject",
    options.failurePolicy ?? "error",
    options.inferTemporal === false ? "numeric-only" : "infer-temporal",
  ].join("|");
}

function parsedRequestKey(
  parser: TemporalParserSpec | "auto",
  options: ParsedColumnOptions,
): string {
  const runtime = getTemporalRuntime();
  let parserPart = "auto";
  if (parser !== "auto") {
    parserPart = runtime === null ? JSON.stringify(parser) : runtime.parserKey(parser);
  }
  // Include runtime generation so lite→full install does not reuse lean caches.
  return `${parserPart}|rt${String(temporalRuntimeGeneration())}|${parsedOptionsKey(options)}`;
}

/** Polyfill-free auto parse for the lean render entry. */
function parseLiteColumn(
  raw: readonly CellValue[],
  parser: TemporalParserSpec | "auto",
  options: ParsedColumnOptions,
): {
  decision: ParsedColumnView["decision"];
  semantic: Float64Array;
  valid: Uint8Array;
  kind: ParsedColumnView["temporalKind"];
  precision: ParsedColumnView["temporalPrecision"];
} {
  if (parser !== "auto") {
    throw new Error(
      `Explicit temporal parser ${JSON.stringify(parser)} requires @ggts-sh/core (full) or @ggts-sh/core/temporal.`,
    );
  }
  const inferTemporal = options.inferTemporal !== false;
  if (!inferTemporal) {
    const { semantic, valid, nonNullCount } = fallbackNumericColumn(raw, false);
    return {
      decision: {
        status: "nominal",
        parser: null,
        parserKey: "lite:numeric-only",
        kind: null,
        precision: null,
        evidence: [],
        nonNullCount,
        validatedCount: 0,
        failedCount: 0,
        candidates: [],
      },
      semantic,
      valid,
      kind: undefined,
      precision: undefined,
    };
  }
  // One pass for pure number columns (the competitive x/y path). Pure non-ISO
  // string columns (color/group series labels) also skip ISO coercion below.
  // They must not enter the number loop: one string column makes it generic.
  const first = raw.find((value) => value !== null);
  const numbers =
    first === undefined || typeof first === "number" ? pureNumberSemantic(raw) : null;
  if (numbers !== null) {
    const { semantic, valid, nonNullCount } = numbers;
    return {
      decision: {
        status: "nominal",
        parser: null,
        // Distinct key so fieldType can classify without re-scanning (and
        // without a first-cell probe that mis-types Date / mixed columns).
        parserKey: "lite:numbers",
        kind: null,
        precision: null,
        evidence: [],
        nonNullCount,
        validatedCount: 0,
        failedCount: 0,
        candidates: [],
      },
      semantic,
      valid,
      kind: undefined,
      precision: undefined,
    };
  }

  const classification = classifyLiteColumn(raw);
  const { nonNullCount, sawIso, sawLabel, sawClock, sawNumber, blockingNonString } = classification;

  // Detect ISO-like string columns without the Temporal polyfill.
  // Every non-null cell must be an ISO-like string (or a finite Date); a
  // mixed column such as ["2024-01-01", 5] must not become temporal — numbers
  // would coerce to epoch ms near 1970 (parity with inferFieldType lean path
  // and the full temporal runtime, which fails non-ISO cells).
  // `sawNumber` is the original blockingNonString path for numbers, kept
  // separate so pure-number columns can take the monomorphic fast path above.
  const temporal = !blockingNonString && !sawNumber && sawIso && !sawLabel;
  if (!temporal) {
    // Pure non-ISO *label* strings (series names): semantic is all-NaN — skip
    // cellsToNumeric. Numeric text ("10") is NOT a label path.
    const { semantic, valid, parserKey } = nonTemporalLiteColumn(raw, classification);
    return {
      decision: {
        status: "nominal",
        parser: null,
        // lite:labels = pure non-ISO strings; lite:auto = mixed / numeric-text
        // (fieldType must fall back to nonTemporalFieldType for the latter).
        parserKey,
        kind: null,
        precision: null,
        evidence: [],
        nonNullCount,
        validatedCount: 0,
        failedCount: 0,
        candidates: [],
      },
      semantic,
      valid,
      kind: undefined,
      precision: undefined,
    };
  }
  const semantic = cellsToNumeric(raw);
  const valid = new Uint8Array(raw.length);
  let validatedCount = 0;
  for (let index = 0; index < semantic.length; index++) {
    if (Number.isFinite(semantic[index]!)) {
      valid[index] = 1;
      validatedCount++;
    }
  }
  const kind = sawClock ? "datetime" : "date";
  const precision = sawClock ? "second" : "date";
  // Evidence is a short sample of non-null raw cells (not a full filter copy).
  const evidence: (string | number | boolean | null)[] = [];
  for (let i = 0; i < raw.length && evidence.length < 5; i++) {
    const value = raw[i]!;
    if (value !== null) evidence.push(value as string | number | boolean | null);
  }
  return {
    decision: {
      status: "temporal",
      parser: "iso",
      parserKey: "lite:iso",
      kind,
      precision,
      evidence,
      nonNullCount,
      validatedCount,
      failedCount: nonNullCount - validatedCount,
      candidates: ["iso"],
    },
    semantic,
    valid,
    kind,
    precision,
  };
}

function nonTemporalLiteColumn(
  raw: readonly CellValue[],
  classification: LiteColumnClassification,
): { semantic: Float64Array; valid: Uint8Array; parserKey: "lite:labels" | "lite:auto" } {
  const { blockingNonString, sawNumber, sawDate, sawNumericLookingString, sawIso, sawLabel } =
    classification;
  const pureNonIsoLabelStrings =
    sawLabel &&
    !sawIso &&
    !sawNumericLookingString &&
    !sawNumber &&
    !sawDate &&
    !blockingNonString;
  const { semantic, valid } = pureNonIsoLabelStrings
    ? allInvalidSemantic(raw.length)
    : fallbackNumericColumn(raw, true);
  return { semantic, valid, parserKey: pureNonIsoLabelStrings ? "lite:labels" : "lite:auto" };
}

type LiteColumnClassification = {
  nonNullCount: number;
  sawIso: boolean;
  /** A string that is not an ISO date. */
  sawLabel: boolean;
  sawClock: boolean;
  sawNumber: boolean;
  sawDate: boolean;
  sawNumericLookingString: boolean;
  blockingNonString: boolean;
};

function classifyLiteColumn(raw: readonly CellValue[]): LiteColumnClassification {
  let nonNullCount = 0;
  let sawIso = false;
  let sawLabel = false;
  let sawClock = false;
  let sawNumber = false;
  let sawDate = false;
  let sawNumericLookingString = false;
  let blockingNonString = false;
  let previous: string | undefined;
  for (const value of raw) {
    if (value === null) continue;
    nonNullCount++;
    if (typeof value === "number") {
      sawNumber = true;
      continue;
    }
    if (typeof value === "string") {
      if (value === previous) continue;
      previous = value;
      if (isIsoLikeString(value)) {
        sawIso = true;
        if (isoHasClock(value)) sawClock = true;
      } else {
        sawLabel = true;
        if (stringLooksNumeric(value)) sawNumericLookingString = true;
      }
      continue;
    }
    if (value instanceof Date && Number.isFinite(value.getTime())) sawDate = true;
    else blockingNonString = true;
  }
  return {
    nonNullCount,
    sawIso,
    sawLabel,
    sawClock,
    sawNumber,
    sawDate,
    sawNumericLookingString,
    blockingNonString,
  };
}

/** Number-or-null columns: direct Float64 copy. Null at the first other cell. */
function pureNumberSemantic(raw: readonly CellValue[]): {
  semantic: Float64Array;
  valid: Uint8Array;
  nonNullCount: number;
} | null {
  const semantic = new Float64Array(raw.length);
  const valid = new Uint8Array(raw.length);
  let nonNullCount = 0;
  for (let index = 0; index < raw.length; index++) {
    const value = raw[index]!;
    if (typeof value === "number") {
      nonNullCount++;
      semantic[index] = value;
      if (Number.isFinite(value)) valid[index] = 1;
    } else if (value === null) {
      semantic[index] = Number.NaN;
    } else {
      return null;
    }
  }
  return { semantic, valid, nonNullCount };
}

/** Nominal string labels: all-invalid semantic (no per-cell coercion). */
function allInvalidSemantic(length: number): { semantic: Float64Array; valid: Uint8Array } {
  const semantic = new Float64Array(length);
  semantic.fill(Number.NaN);
  return { semantic, valid: new Uint8Array(length) };
}

/**
 * Nominal `auto` semantics for a column the full temporal runtime already ruled
 * out as temporal. Same shape split as {@link parseLiteColumn} — pure numbers,
 * pure non-ISO label strings, or full coercion — but in one pass, so the full
 * build never re-coerces every label cell through `cellsToNumeric` (#1863).
 * Also reports the field type it proved, so `fieldType` needs no second walk.
 */
function nominalColumnSemantic(raw: readonly CellValue[]): {
  semantic: Float64Array;
  valid: Uint8Array;
  fieldType: FieldType | null;
} {
  const semantic = new Float64Array(raw.length);
  const valid = new Uint8Array(raw.length);
  let allNumbers = true;
  let allLabelStrings = true;
  for (let index = 0; index < raw.length; index++) {
    const value = raw[index]!;
    if (value === null) {
      semantic[index] = Number.NaN;
      continue;
    }
    if (typeof value === "number") {
      semantic[index] = value;
      if (Number.isFinite(value)) valid[index] = 1;
      allLabelStrings = false;
      continue;
    }
    allNumbers = false;
    if (typeof value !== "string" || isIsoLikeString(value) || stringLooksNumeric(value)) {
      allLabelStrings = false;
    }
  }
  // Pure number columns: arrays already match cellsToNumeric. Pure label
  // strings: semantic is all-NaN, same as the lean path.
  if (allNumbers) return { semantic, valid, fieldType: "quantitative" };
  if (allLabelStrings) return { ...allInvalidSemantic(raw.length), fieldType: "nominal" };
  return { ...fallbackNumericColumn(raw, true), fieldType: null };
}

/**
 * True when a non-ISO string might still coerce via Number() (CSV-ish numeric
 * text). Labels like "s0" / "series-1" are false (letter first after trim).
 */
function stringLooksNumeric(value: string): boolean {
  const first = value.codePointAt(0);
  // Most nominal labels start with printable ASCII ("s0", "series-1").
  // Decide those without allocating a trimmed copy; keep the full trim path
  // for leading whitespace and non-ASCII input.
  if (first !== undefined && first > 0x20 && first < 0x7f) {
    return (first >= 48 && first <= 57) || first === 43 || first === 45 || first === 46;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) return false;
  const c0 = trimmed.codePointAt(0);
  if (c0 === undefined) return false;
  // digit, '+', '-', '.'
  return (c0 >= 48 && c0 <= 57) || c0 === 43 || c0 === 45 || c0 === 46;
}

/**
 * Map monomorphic lean parse keys to field types without re-scanning.
 * Returns null for `lite:auto` (mixed / numeric-text / Dates) so the caller
 * runs {@link nonTemporalFieldType} — a first-cell probe would mis-type pure
 * Date columns as nominal and mixed number/text as quantitative (#1477 review).
 */
function fieldTypeFromLiteDecision(decision: ParsedColumnView["decision"]): FieldType | null {
  switch (decision.parserKey) {
    case "lite:numbers":
    case "lite:numeric-only":
      return "quantitative";
    case "lite:labels":
      return "nominal";
    default:
      return null;
  }
}

function fallbackNumericColumn(
  raw: readonly CellValue[],
  inferTemporal: boolean,
): { semantic: Float64Array; valid: Uint8Array; nonNullCount: number } {
  const semantic = inferTemporal ? cellsToNumeric(raw) : cellsToQuantitative(raw);
  const valid = new Uint8Array(raw.length);
  let nonNullCount = 0;
  for (let index = 0; index < semantic.length; index++) {
    if (raw[index] !== null) nonNullCount++;
    if (Number.isFinite(semantic[index]!)) valid[index] = 1;
  }
  return { semantic, valid, nonNullCount };
}

export {
  parsedOptionsKey,
  parsedRequestKey,
  parseLiteColumn,
  fallbackNumericColumn,
  fieldTypeFromLiteDecision,
  nominalColumnSemantic,
};
