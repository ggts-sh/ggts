/**
 * Pure scale-temporal configuration extraction and monotonic bound helpers.
 *
 * Kept free of `temporal-parse.ts` and `temporal-parse-format.ts` so
 * `validate-structure-style-bins.ts` (loaded on lean render via
 * `structural-gate.ts`) never pulls named or exact-format temporal parsers
 * into numeric/ISO client bundles.
 */
import { isoEpochMs, parseEpochMsValue } from "./temporal-iso.js";
import {
  UTC_TIMEZONE_ALIASES,
  type TemporalDisambiguation,
  type TemporalKind,
  type TemporalParseOptions,
  type TemporalParserSpec,
  type TemporalScaleKind,
} from "./temporal-parse-core.js";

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

/** Optional resolver injecting full temporal bound parsing from `validate()` or full core. */
export type TemporalBoundResolver = (
  value: unknown,
  setup: ExtractedScaleTemporalConfig,
) => number | null;

let registeredTemporalBoundResolver: TemporalBoundResolver | null = null;

/** @internal Register the full temporal bound parser when full temporal support is loaded. */
export function registerTemporalBoundResolver(resolver: TemporalBoundResolver): void {
  registeredTemporalBoundResolver = resolver;
}

/** @internal Active full temporal bound resolver, or null on lean render paths. */
export function getRegisteredTemporalBoundResolver(): TemporalBoundResolver | null {
  return registeredTemporalBoundResolver;
}

const TEMPORAL_SCALE_KINDS: ReadonlySet<string> = /* @__PURE__ */ new Set([
  "date",
  "datetime",
  "time",
  "monthDay",
]);

/** @internal Narrow a string to `TemporalScaleKind`. */
export function isTemporalScaleKind(value: string): value is TemporalScaleKind {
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
 * Lean UTC/ISO + Date + epoch bound parser used on lean render paths when the
 * full temporal runtime is not installed.
 */
export function parseLeanTemporalBoundForConfig(
  value: unknown,
  setup: ExtractedScaleTemporalConfig,
): number | null {
  if (!setup.inputsUsable || value === null || value === undefined) return null;
  const timezone = setup.options.timezone;
  if (timezone !== undefined && !UTC_TIMEZONE_ALIASES.has(timezone)) return null;
  if (value instanceof Date) {
    const epochMs = value.getTime();
    return Number.isFinite(epochMs) ? epochMs : null;
  }
  if (typeof setup.parser === "object" && "epoch" in setup.parser) {
    return parseEpochMsValue(value, setup.parser.epoch);
  }
  if ((setup.parser === "auto" || setup.parser === "iso") && typeof value === "string") {
    const epochMs = isoEpochMs(value);
    return epochMs !== undefined && Number.isFinite(epochMs) ? epochMs : null;
  }
  return null;
}
