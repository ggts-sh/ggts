// The composition diagnostics are shared with React.
export {
  COMPOSITION_DIAGNOSTIC_CATALOG,
  collectCompositionDiagnostics,
  compositionAdvisoryDedupKey,
  duplicateMergeKeyDiagnostic,
  duplicatePlotLayerDiagnostic,
  duplicateScaleChannelDiagnostic,
  isCompositionDiagnostic,
  isDuplicateMergeKeyDiagnostic,
  isDuplicatePlotLayerDiagnostic,
  isDuplicateScaleChannelDiagnostic,
} from "@ggts-sh/compose";
export type {
  CompositionDiagnostic,
  CompositionDiagnosticCode,
  DuplicateMergeKeyDiagnostic,
  DuplicateMergeKeyKind,
  DuplicatePlotLayerDiagnostic,
  DuplicatePlotLayerKind,
  DuplicateScaleChannelDiagnostic,
} from "@ggts-sh/compose";
