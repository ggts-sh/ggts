// @ggts-sh/compose — framework-free PortableSpec assembly.
// @lifecycle-default experimental
export {
  assemblePortableSpec,
  hasPlotLegendFilterIntent,
  hasPlotLegendIntent,
  isFacetedPlotIntent,
  mappedChannelField,
  resolveInteractionScope,
  toLayerInput,
} from "./assemble.js";
export type {
  AssemblePortableSpecInput,
  MarkLayerDescriptorLike,
  ResolveInteractionScopeInput,
} from "./assemble.js";
export { isContainerWidthProp, plotLabel, resolvePlotSize } from "./plot-size.js";
export type { ResolvePlotSizeInput } from "./plot-size.js";
export {
  identityFromInspectInput,
  identityFromSelectInput,
  pickExplicitDatumKey,
  resolveDatumKey,
  resolveInspectIdentity,
} from "./datum-key.js";
export type { DatumKey, ExplicitDatumKeySources, ResolveDatumKeyInput } from "./datum-key.js";
export { sameValue, snapshotValue } from "./equal-props.js";
export { foldPlotLayer } from "./fold.js";
export { splitPlotLook } from "./plot-look.js";
export type { SplitPlot } from "./plot-look.js";
export type { AssembleDraft } from "./fold.js";
export {
  GGPLOT_PROP_ORDER,
  GRAMMAR_DOC_URLS,
  GRAMMAR_FAMILIES,
  GRAMMAR_PROP_NAMES,
  MERGE_KEY_EMIT_ORDER,
  REPLACE_EMIT_ORDER,
  deprecatedGrammarPropPattern,
  grammarCodemodRules,
  grammarDocUrl,
} from "./grammar-families.js";
export type {
  GrammarCodemodForm,
  GrammarFamilyMeta,
  MergeByKeyKind,
  ReplaceKind,
} from "./grammar-families.js";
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
  LegendChannelSet,
  LegendFilterMode,
  ResolvedLegendCapabilities,
  ResolvedLegendChannelCapability,
  ResolvedLegendFilterCapability,
  ResolvedLegendFocusCapability,
} from "./legend-capabilities.js";
export { isHostPlotLayer } from "./types.js";
export type {
  GrammarLayerKind,
  Layer,
  LegendAestheticChannel,
  LegendFilterLayerValue,
  LegendFocusLayerValue,
  MarkLayerDescriptor,
  PlotLayerLike,
} from "./types.js";
export type { PlotInteractionScope, ZoomInput, ZoomOptions } from "./interaction-scope.js";

export {
  COMPOSITION_DIAGNOSTIC_CATALOG,
  isCompositionDiagnostic,
  isDuplicateScaleChannelDiagnostic,
  isDuplicateMergeKeyDiagnostic,
  isDuplicatePlotLayerDiagnostic,
  duplicateScaleChannelDiagnostic,
  duplicateMergeKeyDiagnostic,
  duplicatePlotLayerDiagnostic,
  collectCompositionDiagnostics,
  compositionAdvisoryDedupKey,
} from "./composition-diagnostics.js";
export type {
  CompositionDiagnosticCode,
  DuplicateScaleChannelDiagnostic,
  DuplicateMergeKeyKind,
  DuplicateMergeKeyDiagnostic,
  DuplicatePlotLayerKind,
  DuplicatePlotLayerDiagnostic,
  CompositionDiagnostic,
} from "./composition-diagnostics.js";
