/**
 * `@ggts-sh/spec/internal`: helpers for the other ggts packages. Not public API.
 *
 * Within one major version, only add names here. npm can install an older
 * adapter with a newer `@ggts-sh/spec`.
 */
export { calendarDateFields, toAuthoringDataRef, toDataRef } from "./builder-data.js";
export { didYouMean } from "./errors.js";
export { GEOM_PARAM_KEYS } from "./geom-params.js";
export { HUE_PALETTE_10 } from "./hue-grey-palettes.js";
export { humanizeFieldTitle, spaceFieldName } from "./humanize-field.js";
export { STAT_COLOR_COLUMNS, STAT_Y_COLUMNS, cellToNumber, encodeKey } from "./primitives.js";
export { configuredColorScaleType } from "./scale-color-helpers.js";
export { GEOM_ALIASES } from "./schema-catalog.js";
export { MAX_BINNED_BREAKS } from "./schema-names.js";
export { assertStructuralGate, temporalGuideTypeMismatchError } from "./structural-gate.js";
export { inferTemporalColumn, parseTemporalColumn } from "./temporal-column.js";
export {
  MAX_TEMPORAL_MAJOR_TICKS,
  MAX_TEMPORAL_MINOR_TICKS,
  MIN_TEMPORAL_LABEL_GAP_PX,
  parseTemporalInterval,
  temporalLabelConfigurationError,
  temporalLocaleConfigurationError,
} from "./temporal-interval.js";
export type { TemporalInterval } from "./temporal-interval.js";
export { canonicalTemporalParserKey } from "./temporal-iso.js";
export { TEMPORAL_PARSER_NAMES } from "./temporal-parse-core.js";
export { ensureTemporalPolyfill } from "./temporal-polyfill.js";
export { temporalIntervalTicks } from "./temporal-ticks.js";
