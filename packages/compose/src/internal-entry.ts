/**
 * `@ggts-sh/compose/internal`: helpers for the other ggts packages. Not public API.
 *
 * Within one major version, only add names here. npm can install an older
 * adapter with a newer `@ggts-sh/compose`.
 */
export {
  hasPlotLegendFilterIntent,
  hasPlotLegendIntent,
  isFacetedPlotIntent,
  resolveInteractionScope,
  toLayerInput,
} from "./assemble.js";
export {
  COMPOSITION_DIAGNOSTIC_CATALOG,
  collectCompositionDiagnostics,
  compositionAdvisoryDedupKey,
} from "./composition-diagnostics.js";
export type {
  CompositionDiagnostic,
  CompositionDiagnosticCode,
  DuplicateMergeKeyDiagnostic,
  DuplicateMergeKeyKind,
  DuplicatePlotLayerDiagnostic,
  DuplicatePlotLayerKind,
  DuplicateScaleChannelDiagnostic,
} from "./composition-diagnostics.js";
export {
  identityFromSelectInput,
  pickExplicitDatumKey,
  resolveDatumKey,
  resolveInspectIdentity,
} from "./datum-key.js";
export type { DatumKey } from "./datum-key.js";
export { sameValue, snapshotValue } from "./equal-props.js";
export { grammarCodemodRules } from "./grammar-families.js";
export type { GrammarCodemodForm } from "./grammar-families.js";
export {
  filterEntriesByChannels,
  isLegendFilterPropEnabled,
  isLegendFocusPropEnabled,
  legendMatchesChannels,
  resolveLegendCapabilities,
  resolveLegendFilterCapability,
  resolveLegendFocusCapability,
} from "./legend-capabilities.js";
export type {
  ResolvedLegendCapabilities,
  ResolvedLegendFilterCapability,
  ResolvedLegendFocusCapability,
} from "./legend-capabilities.js";
export { splitPlotLook } from "./plot-look.js";
export type { SplitPlot } from "./plot-look.js";
export { isContainerWidthProp, plotLabel, resolvePlotSize } from "./plot-size.js";
export { isHostPlotLayer } from "./types.js";
export type { GrammarLayerKind, Layer } from "./types.js";
