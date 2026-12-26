/**
 * Shared scale-temporal rules for tier-2 validators, structural binned-style
 * checks, and temporal lint rules.
 *
 * Kept free of TypeBox, `temporal-polyfill`, and runtime imports of
 * `temporal-column.ts` so `structural-gate.ts` stays lightweight on the render
 * path. Single-value bound parsing calls `parseTemporal` / auto candidate
 * matching directly without wrapping values in single-element arrays.
 */
import type { TemporalDecision } from "./temporal-column.js";
import {
  kindReducesFullValue,
  type TemporalDisambiguation,
  type TemporalKind,
  type TemporalParseOptions,
  type TemporalParseResult,
  type TemporalParserSpec,
  type TemporalScaleKind,
} from "./temporal-parse-core.js";
import {
  AUTO_ORDERED_PARSERS,
  PERIOD_PARSERS,
  hasDashYmdPrefix,
  hasFourDigitYearToken,
  parseTemporal,
} from "./temporal-parse.js";
import type { FieldEvidenceEntry } from "./validate-data-evidence.js";

/** Channel field use collected during the layer walk (position, color, or style). */
export interface ChannelFieldUse {
  field: string;
  path: string;
  layerIndex: number;
}

/** Loose scale config shape shared by position, color, numeric-style, and binned-style checks. */
export interface ScaleTemporalConfigInput {
  readonly type?: unknown;
  readonly temporalKind?: unknown;
  readonly parse?: unknown;
  readonly timezone?: unknown;
  readonly disambiguation?: unknown;
  readonly parseFailure?: unknown;
  readonly domain?: unknown;
  readonly breaks?: unknown;
  readonly dateBreaks?: unknown;
  readonly dateMinorBreaks?: unknown;
  readonly dateLabels?: unknown;
  readonly locale?: unknown;
  readonly weekStart?: unknown;
}

export interface ExtractedScaleTemporalConfig {
  readonly requestsTemporal: boolean;
  readonly parseUsable: boolean;
  readonly inputsUsable: boolean;
  readonly parser: TemporalParserSpec | "auto";
  readonly hasExplicitParser: boolean;
  readonly hasEpochParser: boolean;
  readonly options: TemporalParseOptions;
  readonly temporalKind: string | undefined;
  readonly censorsFailures: boolean;
  readonly position: boolean;
}

export interface ParsedTemporalBound {
  readonly epochMs: number;
  readonly kind: TemporalKind;
}

export interface ExplicitDomainBounds {
  readonly hasExplicitDomain: boolean;
  readonly domainBlocksRecovery: boolean;
  readonly bounds: readonly [number, number] | null;
}

export interface TemporalCensorRecovery {
  readonly hasExplicitDomain: boolean;
  /** Authored domain exists but is not a usable two non-null endpoint bound. */
  readonly domainBlocksRecovery: boolean;
  readonly hasBinnedBreaks: boolean;
  /** Authored binned breaks array exists but fails non-null monotonic validation. */
  readonly binnedBreaksMalformed: boolean;
  readonly trainingFields: ReadonlySet<string>;
  readonly constantTrains: boolean;
  /**
   * Channel values (scaled constants or sibling fields) that parse under the
   * configured/auto parser but conflict with temporalKind — runtime includes
   * them in the channel column and throws color-temporal-kind / style-temporal-kind.
   */
  readonly kindConflicts: boolean;
  readonly conflictingKind: TemporalKind | null;
  readonly conflictingKinds: ReadonlySet<TemporalKind>;
}

const TEMPORAL_SCALE_KINDS: ReadonlySet<string> = new Set(["date", "datetime", "time", "monthDay"]);

function isTemporalScaleKind(value: string): value is TemporalScaleKind {
  return TEMPORAL_SCALE_KINDS.has(value);
}

/**
 * True when a scale's `parse` value is safe to hand to temporal helpers.
 *
 * A schema-invalid parser (e.g. `123`, `true`, `{}`, `[]`) is collected as a
 * schema error, but tier-2 and structural checks still run. Only `undefined`,
 * a string, or a well-formed `{ epoch }` / `{ format }` object is usable.
 */
export function temporalParserUsable(parse: unknown): boolean {
  if (parse === undefined || typeof parse === "string") return true;
  if (typeof parse !== "object" || parse === null || Array.isArray(parse)) return false;
  return (
    typeof (parse as { epoch?: unknown }).epoch === "string" ||
    typeof (parse as { format?: unknown }).format === "string"
  );
}

function nonPositionRequestsTemporal(config: ScaleTemporalConfigInput | undefined): boolean {
  return [config?.temporalKind, config?.parse, config?.timezone, config?.disambiguation].some(
    (value) => value !== undefined,
  );
}

function positionRequestsTemporal(config: ScaleTemporalConfigInput | undefined): boolean {
  if (config?.type === "band") return false;
  if (config?.type === "time") return true;
  return [
    config?.parse,
    config?.temporalKind,
    config?.timezone,
    config?.disambiguation,
    config?.parseFailure,
    config?.dateBreaks,
    config?.dateMinorBreaks,
    config?.dateLabels,
    config?.type === undefined ? config?.locale : undefined,
    config?.weekStart,
  ].some((value) => value !== undefined);
}

/** True when a position axis scale config requests temporal semantics (not band). */
export function scaleRequestsTime(
  scales: Record<string, unknown> | undefined,
  axis: "x" | "y",
): boolean {
  return positionRequestsTemporal(scales?.[axis] as ScaleTemporalConfigInput | undefined);
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

function isEpochParser(parse: unknown, parseUsable: boolean): boolean {
  return parseUsable && typeof parse === "object" && parse !== null && "epoch" in parse;
}

function buildTemporalParseOptions(
  config: ScaleTemporalConfigInput | undefined,
): TemporalParseOptions {
  const options: TemporalParseOptions = {};
  if (typeof config?.timezone === "string") options.timezone = config.timezone;
  if (typeof config?.disambiguation === "string") {
    options.disambiguation = config.disambiguation as TemporalDisambiguation;
  }
  return options;
}

/**
 * Extract normalized temporal configuration from a scale spec.
 * `monthDay` defaults `parse` to `"md"` strictly when `position` is true.
 */
export function extractScaleTemporalConfig(
  config: ScaleTemporalConfigInput | undefined,
  opts?: { readonly position?: boolean },
): ExtractedScaleTemporalConfig {
  const position = opts?.position === true;
  const parse = config?.parse;
  const parseUsable = temporalParserUsable(parse);
  const defaultParser: TemporalParserSpec | "auto" =
    position && config?.temporalKind === "monthDay" ? "md" : "auto";
  const parser: TemporalParserSpec | "auto" = parseUsable
    ? ((parse as TemporalParserSpec | undefined) ?? defaultParser)
    : "auto";
  return {
    requestsTemporal: position
      ? positionRequestsTemporal(config)
      : nonPositionRequestsTemporal(config),
    parseUsable,
    inputsUsable:
      parseUsable && isOptionalString(config?.timezone) && isOptionalString(config?.disambiguation),
    parser,
    hasExplicitParser: parse !== undefined,
    hasEpochParser: isEpochParser(parse, parseUsable),
    options: buildTemporalParseOptions(config),
    temporalKind: typeof config?.temporalKind === "string" ? config.temporalKind : undefined,
    censorsFailures: config?.parseFailure === "censor",
    position,
  };
}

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
 * Parse binned boundaries, rejecting arrays shorter than 2, null/undefined
 * entries, unparseable or non-finite values, and non-strictly-increasing order.
 */
export function parseMonotonicBinnedBounds(
  values: readonly unknown[],
  parseBound: (value: unknown) => number | null,
): number[] | null {
  if (values.length < 2) return null;
  const mapped: number[] = [];
  for (let index = 0; index < values.length; index++) {
    const value = values[index];
    if (value === null || value === undefined) return null;
    const semantic = parseBound(value);
    if (semantic === null || !Number.isFinite(semantic)) return null;
    if (index > 0 && semantic <= mapped[index - 1]!) return null;
    mapped.push(semantic);
  }
  return mapped;
}

/**
 * Validate an explicit two-endpoint recovery domain, rejecting non-2-element
 * arrays, null/undefined endpoints, and unparseable/non-finite endpoints.
 */
export function parseExplicitDomainBounds(
  domain: unknown,
  parseBound: (value: unknown) => number | null,
): ExplicitDomainBounds {
  if (!Array.isArray(domain)) {
    return { hasExplicitDomain: false, domainBlocksRecovery: false, bounds: null };
  }
  if (domain.length !== 2 || domain[0] === null || domain[1] === null) {
    return { hasExplicitDomain: false, domainBlocksRecovery: true, bounds: null };
  }
  const lower = parseBound(domain[0]);
  const upper = parseBound(domain[1]);
  if (lower === null || upper === null || !Number.isFinite(lower) || !Number.isFinite(upper)) {
    return { hasExplicitDomain: false, domainBlocksRecovery: true, bounds: null };
  }
  return { hasExplicitDomain: true, domainBlocksRecovery: false, bounds: [lower, upper] };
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
