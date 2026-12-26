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
import { parseIsoUtc } from "./temporal-parse.js";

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

interface LeanStringInfo {
  isIso: boolean;
  looksNumeric: boolean;
  kind: TemporalKind | null;
  precision: TemporalPrecision | null;
  num: number;
  isValid: 0 | 1;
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

function inspectLeanString(value: string): LeanStringInfo {
  const iso = parseIsoUtc(value);
  if (iso.ok) {
    return {
      isIso: true,
      looksNumeric: false,
      kind: iso.kind,
      precision: iso.precision,
      num: iso.epochMs,
      isValid: 1,
    };
  }
  if (stringLooksNumeric(value)) {
    const num = Number(value);
    return {
      isIso: false,
      looksNumeric: true,
      kind: null,
      precision: null,
      num,
      isValid: Number.isFinite(num) ? 1 : 0,
    };
  }
  return {
    isIso: false,
    looksNumeric: false,
    kind: null,
    precision: null,
    num: Number.NaN,
    isValid: 0,
  };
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
  previousString: string | undefined;
  previousInfo: LeanStringInfo | undefined;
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
    previousString: undefined,
    previousInfo: undefined,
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

function scanStringCell(state: ScanState, value: string): LeanStringInfo {
  let info = state.previousInfo;
  if (value !== state.previousString || info === undefined) {
    info = inspectLeanString(value);
    state.previousString = value;
    state.previousInfo = info;
  }
  if (info.isIso && info.kind !== null && info.precision !== null) {
    state.sawIso = true;
    recordTemporalMeta(state, info.kind, info.precision);
    pushTemporalEvidence(state, value);
  } else {
    state.sawLabel = true;
    if (info.looksNumeric) state.sawNumericString = true;
  }
  return info;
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

function scanLeanColumn(
  values: readonly unknown[],
  semantic?: Float64Array,
  valid?: Uint8Array,
): LeanTemporalClassification {
  const state = createScanState();
  for (let index = 0; index < values.length; index++) {
    const value = values[index];
    if (value === null || value === undefined) {
      if (semantic !== undefined) semantic[index] = Number.NaN;
      continue;
    }
    state.nonNullCount++;
    if (typeof value === "number") {
      state.sawNumber = true;
      if (semantic !== undefined) {
        semantic[index] = value;
        if (Number.isFinite(value)) valid![index] = 1;
      }
      continue;
    }
    if (typeof value === "string") {
      const info = scanStringCell(state, value);
      if (semantic !== undefined) {
        semantic[index] = info.num;
        if (info.isValid === 1) valid![index] = 1;
      }
      continue;
    }
    if (value instanceof Date) {
      const epochMs = value.getTime();
      if (Number.isFinite(epochMs)) {
        state.sawDate = true;
        recordTemporalMeta(state, "datetime", "millisecond");
        pushTemporalEvidence(state, value);
        if (semantic !== undefined) {
          semantic[index] = epochMs;
          valid![index] = 1;
        }
      } else {
        state.blockingNonTemporal = true;
        if (semantic !== undefined) semantic[index] = Number.NaN;
      }
      continue;
    }
    state.blockingNonTemporal = true;
    if (semantic !== undefined) {
      semantic[index] = typeof value === "boolean" ? (value ? 1 : 0) : Number.NaN;
      if (typeof value === "boolean") valid![index] = 1;
    }
  }
  return buildClassification(state);
}

/**
 * Single-pass, non-allocating lean temporal classification.
 * Returns decision, proven field type, and nominal shape without allocating
 * typed arrays.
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
  const classification = scanLeanColumn(values, semantic, valid);
  return { ...classification, semantic, valid };
}
