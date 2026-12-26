/**
 * Single-pass lean (polyfill-free, TypeBox-free) column classification and parsing.
 *
 * Shared by `@ggts-sh/core` lean table parsing, detached position parsing, and
 * lean color/style column parsing so every lean path agrees on ISO strings,
 * native `Date` values, mixed `Date`/ISO columns, numeric text, and exact
 * clock precision without allocating discarded typed arrays during inference.
 */
import type { TemporalDecision } from "./temporal-column.js";
import {
  finestPrecision,
  type TemporalKind,
  type TemporalPrecision,
} from "./temporal-parse-core.js";
import { isoEpochMs } from "./temporal-parse.js";

export type LeanFieldType = "quantitative" | "temporal" | "nominal";
export type LeanNominalShape = "numbers" | "labels" | "mixed";

export interface LeanTemporalClassification {
  decision: TemporalDecision;
  fieldType: LeanFieldType;
  nominalShape: LeanNominalShape | null;
}

export interface LeanTemporalColumn extends LeanTemporalClassification {
  semantic: Float64Array;
  valid: Uint8Array;
}

interface LeanBuffers {
  semantic: Float64Array;
  valid: Uint8Array;
}

/**
 * True when a non-ISO string might still coerce via Number() (CSV-ish numeric
 * text). Labels like "s0" / "series-1" return false without allocating a trim.
 */
function stringLooksNumeric(value: string): boolean {
  const first = value.codePointAt(0);
  if (first !== undefined && first > 0x20 && first < 0x7f) {
    return (first >= 48 && first <= 57) || first === 43 || first === 45 || first === 46;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) return false;
  const c0 = trimmed.codePointAt(0);
  if (c0 === undefined) return false;
  return (c0 >= 48 && c0 <= 57) || c0 === 43 || c0 === 45 || c0 === 46;
}

function isoPrecisionOf(value: string): TemporalPrecision {
  if (value.length === 10) return "date";
  if (value[16] !== ":") return "minute";
  return value[19] === "." ? "millisecond" : "second";
}

interface ScanState {
  nonNullCount: number;
  sawIso: boolean;
  sawLabel: boolean;
  sawNumber: boolean;
  sawDate: boolean;
  sawNumericString: boolean;
  blockingNonTemporal: boolean;
  kind: TemporalKind | null;
  precision: TemporalPrecision | null;
  evidence: (string | number | boolean | null)[];
  prevString: string | undefined;
  prevIsIso: boolean;
  prevLooksNumeric: boolean;
  prevKind: TemporalKind | null;
  prevPrecision: TemporalPrecision | null;
  prevNum: number;
  prevValid: boolean;
}

function createScanState(): ScanState {
  return {
    nonNullCount: 0,
    sawIso: false,
    sawLabel: false,
    sawNumber: false,
    sawDate: false,
    sawNumericString: false,
    blockingNonTemporal: false,
    kind: null,
    precision: null,
    evidence: [],
    prevString: undefined,
    prevIsIso: false,
    prevLooksNumeric: false,
    prevKind: null,
    prevPrecision: null,
    prevNum: Number.NaN,
    prevValid: false,
  };
}

function recordTemporalMeta(
  state: ScanState,
  kind: TemporalKind,
  precision: TemporalPrecision,
): void {
  state.kind = state.kind === "datetime" || kind === "datetime" ? "datetime" : "date";
  state.precision = finestPrecision(state.precision, precision);
}

function pushTemporalEvidence(state: ScanState, value: string | Date): void {
  if (
    state.evidence.length < 5 &&
    !state.sawNumber &&
    !state.sawLabel &&
    !state.blockingNonTemporal
  ) {
    state.evidence.push(value instanceof Date ? value.toISOString() : value);
  }
}

function cacheStringClassification(state: ScanState, value: string): void {
  state.prevString = value;
  const epochMs = isoEpochMs(value);
  if (epochMs !== undefined) {
    const precision = isoPrecisionOf(value);
    state.prevIsIso = true;
    state.prevLooksNumeric = false;
    state.prevKind = precision === "date" ? "date" : "datetime";
    state.prevPrecision = precision;
    state.prevNum = epochMs;
    state.prevValid = true;
    return;
  }
  state.prevIsIso = false;
  state.prevKind = null;
  state.prevPrecision = null;
  if (stringLooksNumeric(value)) {
    const num = Number(value);
    state.prevLooksNumeric = true;
    state.prevNum = num;
    state.prevValid = Number.isFinite(num);
    return;
  }
  state.prevLooksNumeric = false;
  state.prevNum = Number.NaN;
  state.prevValid = false;
}

function scanStringCell(state: ScanState, value: string): void {
  if (value !== state.prevString) cacheStringClassification(state, value);
  if (state.prevIsIso && state.prevKind !== null && state.prevPrecision !== null) {
    state.sawIso = true;
    recordTemporalMeta(state, state.prevKind, state.prevPrecision);
    pushTemporalEvidence(state, value);
    return;
  }
  state.sawLabel = true;
  if (state.prevLooksNumeric) state.sawNumericString = true;
}

function nominalDecision(parserKey: string, nonNullCount: number): TemporalDecision {
  return {
    status: "nominal",
    parser: null,
    parserKey,
    kind: null,
    precision: null,
    evidence: [],
    nonNullCount,
    validatedCount: 0,
    failedCount: 0,
    candidates: [],
  };
}

function isTemporalState(state: ScanState): boolean {
  return (
    !state.blockingNonTemporal &&
    !state.sawNumber &&
    !state.sawLabel &&
    (state.sawIso || state.sawDate)
  );
}

function isPureNumbersState(state: ScanState): boolean {
  return (
    state.nonNullCount === 0 ||
    (!state.sawLabel && !state.sawIso && !state.sawDate && !state.blockingNonTemporal)
  );
}

function isPureLabelsState(state: ScanState): boolean {
  return (
    state.sawLabel &&
    !state.sawIso &&
    !state.sawNumericString &&
    !state.sawNumber &&
    !state.sawDate &&
    !state.blockingNonTemporal
  );
}

function buildClassification(state: ScanState): LeanTemporalClassification {
  if (isTemporalState(state)) {
    const parser = state.sawIso ? "iso" : "native-date";
    return {
      fieldType: "temporal",
      nominalShape: null,
      decision: {
        status: "temporal",
        parser,
        parserKey: state.sawIso ? "lite:iso" : "lite:native-date",
        kind: state.kind ?? "datetime",
        precision: state.precision ?? "millisecond",
        evidence: state.evidence,
        nonNullCount: state.nonNullCount,
        validatedCount: state.nonNullCount,
        failedCount: 0,
        candidates: [parser],
      },
    };
  }
  if (isPureNumbersState(state)) {
    return {
      fieldType: "quantitative",
      nominalShape: "numbers",
      decision: nominalDecision("lite:numbers", state.nonNullCount),
    };
  }
  const pureLabels = isPureLabelsState(state);
  return {
    fieldType: "nominal",
    nominalShape: pureLabels ? "labels" : "mixed",
    decision: nominalDecision(pureLabels ? "lite:labels" : "lite:auto", state.nonNullCount),
  };
}

function writeCell(buffers: LeanBuffers | undefined, index: number, value: number, ok: boolean) {
  if (buffers === undefined) return;
  buffers.semantic[index] = value;
  if (ok) buffers.valid[index] = 1;
}

function scanLeanColumn(
  values: readonly unknown[],
  buffers?: LeanBuffers,
): LeanTemporalClassification {
  const state = createScanState();
  for (let index = 0; index < values.length; index++) {
    const value = values[index];
    if (value === null || value === undefined) {
      if (buffers !== undefined) buffers.semantic[index] = Number.NaN;
      continue;
    }
    state.nonNullCount++;
    if (typeof value === "number") {
      state.sawNumber = true;
      writeCell(buffers, index, value, Number.isFinite(value));
      continue;
    }
    if (typeof value === "string") {
      scanStringCell(state, value);
      writeCell(buffers, index, state.prevNum, state.prevValid);
      continue;
    }
    if (value instanceof Date) {
      const epochMs = value.getTime();
      if (Number.isFinite(epochMs)) {
        state.sawDate = true;
        recordTemporalMeta(state, "datetime", "millisecond");
        pushTemporalEvidence(state, value);
        writeCell(buffers, index, epochMs, true);
      } else {
        state.blockingNonTemporal = true;
        writeCell(buffers, index, Number.NaN, false);
      }
      continue;
    }
    state.blockingNonTemporal = true;
    const isBool = typeof value === "boolean";
    writeCell(buffers, index, isBool ? (value ? 1 : 0) : Number.NaN, isBool);
  }
  return buildClassification(state);
}

/**
 * Single-pass lean temporal classification that skips typed-array allocations.
 * Returns decision, proven field type, and nominal shape.
 */
export function classifyLeanTemporalColumn(values: readonly unknown[]): LeanTemporalClassification {
  return scanLeanColumn(values);
}

/**
 * Single-pass lean column classification and materialization into semantic and
 * valid typed arrays.
 */
export function parseLeanTemporalColumn(values: readonly unknown[]): LeanTemporalColumn {
  const semantic = new Float64Array(values.length);
  const valid = new Uint8Array(values.length);
  const classification = scanLeanColumn(values, { semantic, valid });
  return { ...classification, semantic, valid };
}
