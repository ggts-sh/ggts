/**
 * Polyfill-free, TypeBox-free temporal core (`@ggts-sh/spec/temporal-core`).
 *
 * Owns fast-reject ISO/UTC parsing, shared temporal constants and rules,
 * timezone validity caching, and single-pass lean column classification
 * without loading `temporal-polyfill` or `typebox`.
 *
 * Lifecycle (Hadley lesson 13; meanings in CONTRIBUTING.md): tags collected
 * into lifecycle.json by scripts/gen-lifecycle.ts.
 */
// @lifecycle-default experimental

export {
  MONTH_DAY_REFERENCE_YEAR,
  TEMPORAL_PARSER_NAMES,
  TemporalParseError,
  UTC_TIMEZONE_ALIASES,
  isLeapYear,
  kindReducesFullValue,
  temporalImplementation,
  timezoneValidationFailure,
} from "./temporal-parse-core.js";
export type {
  TemporalDisambiguation,
  TemporalKind,
  TemporalParseOptions,
  TemporalParseResult,
  TemporalParserName,
  TemporalParserSpec,
  TemporalPrecision,
  TemporalScaleKind,
} from "./temporal-parse-core.js";

export {
  canonicalTemporalParserKey,
  isoEpochMs,
  parseIsoUtc,
  parseTemporal,
  temporalParserConfigurationError,
} from "./temporal-parse.js";

export { inferTemporalColumn, parseTemporalColumn } from "./temporal-column.js";
export type { ParsedTemporalColumn, TemporalDecision, TemporalFailure } from "./temporal-column.js";

export { classifyLeanTemporalColumn, parseLeanTemporalColumn } from "./temporal-lean.js";
export type {
  LeanFieldType,
  LeanNominalShape,
  LeanTemporalClassification,
  LeanTemporalColumn,
} from "./temporal-lean.js";
