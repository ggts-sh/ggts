/**
 * Shared scale-temporal rules for tier-2 validators, structural binned-style
 * checks, and temporal lint rules.
 *
 * Kept free of TypeBox, `temporal-polyfill`, and runtime imports of
 * `temporal-column.ts` so `structural-gate.ts` stays lightweight on the render
 * path. Single-value bound parsing calls `parseTemporal` / auto candidate
 * matching directly without wrapping values in single-element arrays.
 */
import {
  extractScaleTemporalConfig,
  isTemporalScaleKind,
  parseExplicitDomainBounds,
  parseMonotonicBinnedBounds,
  scaleRequestsTime,
  temporalParserUsable,
  type ChannelFieldUse,
  type ExtractedScaleTemporalConfig,
  type ParsedTemporalBound,
  type ScaleTemporalConfigInput,
  type TemporalCensorRecovery,
} from "./scale-temporal-config.js";
import type { TemporalDecision } from "./temporal-column.js";
import {
  kindReducesFullValue,
  type TemporalKind,
  type TemporalParseOptions,
  type TemporalParseResult,
  type TemporalParserSpec,
} from "./temporal-parse-core.js";
import {
  AUTO_ORDERED_PARSERS,
  PERIOD_PARSERS,
  hasDashYmdPrefix,
  hasFourDigitYearToken,
  parseTemporal,
} from "./temporal-parse.js";
import type { FieldEvidenceEntry } from "./validate-data-evidence.js";

export {
  extractScaleTemporalConfig,
  parseExplicitDomainBounds,
  parseMonotonicBinnedBounds,
  scaleRequestsTime,
  temporalParserUsable,
  type ChannelFieldUse,
  type ExtractedScaleTemporalConfig,
  type ParsedTemporalBound,
  type ScaleTemporalConfigInput,
  type TemporalCensorRecovery,
};

function toBound(result: TemporalParseResult): ParsedTemporalBound | null {
  return result.ok && Number.isFinite(result.epochMs)
    ? { epochMs: result.epochMs, kind: result.kind }
    : null;
}

function matchSingleAutoTemporal(
  value: string,
  options: TemporalParseOptions,
): ParsedTemporalBound | null {
  const iso = toBound(parseTemporal(value, "iso", options));
  if (iso !== null) return iso;
  for (const parser of PERIOD_PARSERS) {
    const period = toBound(parseTemporal(value, parser, options));
    if (period !== null) return period;
  }
  if (!hasFourDigitYearToken(value) || hasDashYmdPrefix(value)) return null;
  let matchCount = 0;
  let matched: ParsedTemporalBound | null = null;
  for (const parser of AUTO_ORDERED_PARSERS) {
    const parsed = parseTemporal(value, parser, options);
    if (!parsed.ok) continue;
    matchCount++;
    if (matchCount > 1) return null;
    matched = toBound(parsed);
  }
  return matched;
}

/**
 * Parse one temporal bound or constant without single-element array wrapping.
 * Matches single-cell `parseTemporalColumn([value], parser, options)` semantics.
 */
export function parseTemporalBound(
  value: unknown,
  parser: TemporalParserSpec | "auto",
  options: TemporalParseOptions = {},
): ParsedTemporalBound | null {
  if (value === null || value === undefined) return null;
  if (!(value instanceof Date) && typeof value !== "string" && typeof value !== "number") {
    return null;
  }
  if (parser !== "auto") return toBound(parseTemporal(value, parser, options));
  if (value instanceof Date) return toBound(parseTemporal(value, "iso", options));
  if (typeof value !== "string") return null;
  return matchSingleAutoTemporal(value, options);
}

/** Parse one temporal bound using an extracted scale config; returns null when inputs are unusable. */
export function parseTemporalBoundForConfig(
  value: unknown,
  setup: ExtractedScaleTemporalConfig,
): ParsedTemporalBound | null {
  if (!setup.inputsUsable) return null;
  return parseTemporalBound(value, setup.parser, setup.options);
}

function parsePositionDomainBound(
  value: unknown,
  setup: ExtractedScaleTemporalConfig,
): number | null {
  const parsed = parseTemporalBoundForConfig(value, setup);
  if (parsed !== null) return parsed.epochMs;
  // Core `positionValuesToNumeric` passes finite numbers through as epoch ms
  // when a position scale has a concrete parser or reducing temporalKind
  // (epoch parsers already converted via `parseTemporal` above).
  const reduces =
    setup.temporalKind !== undefined &&
    isTemporalScaleKind(setup.temporalKind) &&
    kindReducesFullValue(setup.temporalKind);
  if (
    setup.inputsUsable &&
    !setup.hasEpochParser &&
    typeof value === "number" &&
    Number.isFinite(value) &&
    (setup.parser !== "auto" || reduces)
  ) {
    return value;
  }
  return null;
}

/**
 * True when an authored `temporalKind` disagrees with a parsed column or value kind.
 * `time` and `monthDay` reduce `date`/`datetime` strictly for position scales.
 */
export function temporalKindMismatch(
  expected: unknown,
  actual: TemporalKind | null | undefined,
  opts?: { readonly position?: boolean },
): boolean {
  if (typeof expected !== "string" || actual === null || actual === undefined) return false;
  if (actual === expected) return false;
  if (opts?.position === true && isTemporalScaleKind(expected) && kindReducesFullValue(expected)) {
    return actual !== "date" && actual !== "datetime";
  }
  return true;
}

function fieldCanTrainTemporal(type: string | null): boolean {
  return type === "temporal" || type === "quantitative" || type === "nominal" || type === "ordinal";
}

function evaluateTrainingFields(input: {
  setup: ExtractedScaleTemporalConfig;
  uses: readonly ChannelFieldUse[];
  evidenceOf: (use: ChannelFieldUse) => FieldEvidenceEntry | undefined;
  conflictingKinds: Set<TemporalKind>;
}): { trainingFields: ReadonlySet<string>; conflictingKind: TemporalKind | null } {
  const { setup, uses, evidenceOf, conflictingKinds } = input;
  const trainingFields = new Set<string>();
  let conflictingKind: TemporalKind | null = null;
  if (!setup.inputsUsable || !setup.requestsTemporal) {
    return { trainingFields, conflictingKind };
  }
  for (const use of uses) {
    const info = evidenceOf(use);
    if (!fieldCanTrainTemporal(info?.type ?? null)) continue;
    const decision = info?.decision(setup.parser, setup.options) ?? null;
    if (decision === null) continue;
    if (decision.status !== "temporal" && (decision.validatedCount ?? 0) === 0) continue;
    if (
      decision.kind !== null &&
      temporalKindMismatch(setup.temporalKind, decision.kind, { position: setup.position })
    ) {
      conflictingKind = decision.kind;
      conflictingKinds.add(decision.kind);
      continue;
    }
    trainingFields.add(use.field);
  }
  return { trainingFields, conflictingKind };
}

function evaluateTrainingConstants(
  constants: readonly unknown[],
  setup: ExtractedScaleTemporalConfig,
  conflictingKinds: Set<TemporalKind>,
): { constantTrains: boolean; conflictingKind: TemporalKind | null } {
  let constantTrains = false;
  let conflictingKind: TemporalKind | null = null;
  if (!setup.inputsUsable || !setup.requestsTemporal) {
    return { constantTrains, conflictingKind };
  }
  for (const value of constants) {
    const parsed = parseTemporalBound(value, setup.parser, setup.options);
    if (parsed === null) continue;
    if (temporalKindMismatch(setup.temporalKind, parsed.kind, { position: setup.position })) {
      conflictingKind = parsed.kind;
      conflictingKinds.add(parsed.kind);
    } else {
      constantTrains = true;
    }
  }
  return { constantTrains, conflictingKind };
}

/**
 * Evaluate channel-wide censor recovery and kind conflicts for position,
 * color/fill, and numeric-style temporal scales.
 */
export function evaluateTemporalCensorRecovery(input: {
  config: ScaleTemporalConfigInput | undefined;
  setup: ExtractedScaleTemporalConfig;
  uses: readonly ChannelFieldUse[];
  constants?: readonly unknown[];
  evidenceOf: (use: ChannelFieldUse) => FieldEvidenceEntry | undefined;
}): TemporalCensorRecovery {
  const { config, setup, uses, constants = [], evidenceOf } = input;
  const parseDomainEpoch = (value: unknown): number | null =>
    setup.position
      ? parsePositionDomainBound(value, setup)
      : (parseTemporalBoundForConfig(value, setup)?.epochMs ?? null);
  const parseBreakEpoch = (value: unknown): number | null =>
    parseTemporalBoundForConfig(value, setup)?.epochMs ?? null;
  const domain = parseExplicitDomainBounds(config?.domain, parseDomainEpoch);
  const isBinnedWithBreaks = config?.type === "binned" && Array.isArray(config.breaks);
  const hasBinnedBreaks =
    isBinnedWithBreaks &&
    parseMonotonicBinnedBounds(config.breaks as readonly unknown[], parseBreakEpoch) !== null;
  const conflictingKinds = new Set<TemporalKind>();
  const fieldResult = evaluateTrainingFields({ setup, uses, evidenceOf, conflictingKinds });
  const constantResult = evaluateTrainingConstants(constants, setup, conflictingKinds);
  const conflictingKind = constantResult.conflictingKind ?? fieldResult.conflictingKind;
  return {
    hasExplicitDomain: domain.hasExplicitDomain,
    domainBlocksRecovery: domain.domainBlocksRecovery,
    hasBinnedBreaks,
    binnedBreaksMalformed: isBinnedWithBreaks && !hasBinnedBreaks,
    trainingFields: fieldResult.trainingFields,
    constantTrains: constantResult.constantTrains,
    kindConflicts: conflictingKinds.size > 0,
    conflictingKind,
    conflictingKinds,
  };
}

/**
 * True when a failing/unverified field or constant recovers under `parseFailure: "censor"`.
 * Requires a concrete parser (explicit or position `monthDay` default `"md"`),
 * no blocking domain, no channel kind conflict, and at least one valid parsed
 * value, sibling training field, constant, or valid bound.
 */
export function censoredTemporalRecovers(input: {
  setup: ExtractedScaleTemporalConfig;
  decision: Pick<TemporalDecision, "status" | "validatedCount"> | null | undefined;
  field: string | null;
  recovery: TemporalCensorRecovery;
}): boolean {
  const { setup, decision, field, recovery } = input;
  if (setup.parser === "auto" || !setup.censorsFailures) return false;
  if (decision !== null && decision !== undefined && decision.status !== "invalid") return false;
  if (recovery.domainBlocksRecovery || recovery.kindConflicts) return false;
  if ((decision?.validatedCount ?? 0) > 0) return true;
  if (recovery.hasExplicitDomain || recovery.hasBinnedBreaks || recovery.constantTrains) {
    return true;
  }
  for (const trainingField of recovery.trainingFields) {
    if (trainingField !== field) return true;
  }
  return false;
}

/**
 * True when a partial-invalid censored column failed recovery only because of
 * a channel-level `temporalKind` conflict already recorded in `recovery`.
 */
export function isPartialInvalidKindConflict(
  recovery: TemporalCensorRecovery,
  decision: Pick<TemporalDecision, "status" | "validatedCount" | "kind"> | null | undefined,
): boolean {
  return (
    recovery.kindConflicts &&
    decision?.status === "invalid" &&
    decision.validatedCount > 0 &&
    decision.kind !== null &&
    recovery.conflictingKinds.has(decision.kind)
  );
}
