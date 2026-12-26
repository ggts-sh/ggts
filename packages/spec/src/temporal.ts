/**
 * Temporal authoring helpers and compatibility facade.
 *
 * Implementation is split:
 *  - temporal-parse-core.ts — types/schema, calendar parts→epoch, timezone
 *  - temporal-parse-format.ts — exact-format compile cache + parse
 *  - temporal-parse.ts — named engines, parseTemporal dispatcher, public re-exports
 *  - temporal-column.ts — inferTemporalColumn / parseTemporalColumn
 *  - temporal-helpers.ts — ymd/dmy/… and epoch helpers (UTC only, no polyfill)
 *  - this file — re-exports, so existing `./temporal.js` imports stay stable.
 *
 * This file registers the Temporal polyfill so a bundler that
 * tree-shakes `@ggts-sh/spec` for `parseTemporal` / column helpers still gets
 * non-UTC zones. Lean render never imports this facade (only portable + core
 * render, which stay free of the polyfill).
 */

import { ensureTemporalPolyfill } from "./temporal-polyfill.js";

// Side-effect for every public temporal facade import (parseTemporal, …).
ensureTemporalPolyfill();

export {
  TEMPORAL_PARSER_NAMES,
  TemporalParseError,
  canonicalTemporalParserKey,
  parseTemporal,
  temporalImplementation,
  temporalParserConfigurationError,
  type TemporalDisambiguation,
  type TemporalKind,
  type TemporalScaleKind,
  MONTH_DAY_REFERENCE_YEAR,
  type TemporalParseOptions,
  type TemporalParseResult,
  type TemporalParserName,
  type TemporalParserSpec,
  type TemporalPrecision,
} from "./temporal-parse.js";
export { TemporalParserSpecSchema } from "./temporal-parse-schema.js";

export {
  inferTemporalColumn,
  parseTemporalColumn,
  type ParsedTemporalColumn,
  type TemporalDecision,
  type TemporalFailure,
} from "./temporal-column.js";

export * from "./temporal-helpers.js";
