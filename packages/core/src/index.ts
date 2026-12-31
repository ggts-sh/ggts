// @ggts-sh/core — PURE entrypoint (Node/edge/workers; no DOM globals).
// Lean entry: `@ggts-sh/core/render`. DOM half: `@ggts-sh/core/dom`.
// Helpers that only the ggts packages use: `@ggts-sh/core/internal`.
// Dependency direction: spec <- core <- svelte.

// Explicit registration (#1420): no module-scope side effects. Call registerAll(),
// registerBasic(), per-family register*(), or installCandidates() (#1421).
export { registerAll, registerBasic } from "./register.js";
export { registerAllStatFrames } from "./pipeline/frame-stats-register-all.js";
export { registerAllGeomBatches } from "./pipeline/geometry-register-all.js";
export { installTemporal, installTemporalWithoutPolyfill } from "./install-temporal.js";
export { installCandidates } from "./install-candidates.js";

// Per-family registration (<Geom*> self-registration, #1422).
export { registerContinuousLegend } from "./legend-register-continuous.js";
export { registerDiscreteLegend } from "./legend-register-discrete.js";
export { registerBandGuide } from "./layout/register-band-guide.js";
export { registerCoordTransform } from "./pipeline/register-coord-transform.js";
export { registerFacets } from "./pipeline/register-facets.js";
export { registerPolar } from "./pipeline/register-polar.js";
export { registerAllStyleKinds } from "./pipeline/register-style-all.js";
export { registerFiniteStyle } from "./pipeline/register-style-finite.js";
export { registerNumericStyle } from "./pipeline/register-style-numeric.js";
export { registerAllColorKinds } from "./pipeline/register-color-all.js";
export { registerBinnedColor } from "./pipeline/register-color-binned.js";
export { registerIdentityColor } from "./pipeline/register-color-identity.js";
export { registerManualColor } from "./pipeline/register-color-manual.js";
export { registerOrdinalColor } from "./pipeline/register-color-ordinal.js";
export { registerDefaultOrdinalColor } from "./pipeline/register-color-ordinal-default.js";
export { registerSequentialColor } from "./pipeline/register-color-sequential.js";
export { registerBasicAreas } from "./pipeline/register-basic-areas.js";
export { registerBasicBars } from "./pipeline/register-basic-bars.js";
export { registerBasicGlyphs } from "./pipeline/register-basic-glyphs.js";
export { registerBasicLines } from "./pipeline/register-basic-lines.js";
export { registerBasicPoints } from "./pipeline/register-basic-points.js";
export { registerBasicRects } from "./pipeline/register-basic-rects.js";
export { registerBasicSegments } from "./pipeline/register-basic-segments.js";
export { registerAbline } from "./pipeline/register-abline.js";
export { registerAlign } from "./pipeline/register-align.js";
export { registerBin } from "./pipeline/register-bin.js";
export { registerBin2d } from "./pipeline/register-bin-2d.js";
export { registerBoxplot } from "./pipeline/register-boxplot.js";
export { registerConnect } from "./pipeline/register-connect.js";
export { registerContour } from "./pipeline/register-contour.js";
export { registerCrossbar } from "./pipeline/register-crossbar.js";
export { registerCurve } from "./pipeline/register-curve.js";
export { registerDensity } from "./pipeline/register-density.js";
export { registerDensity2d } from "./pipeline/register-density-2d.js";
export { registerDensity2dFilled } from "./pipeline/register-density-2d-filled.js";
export { registerDotplot } from "./pipeline/register-dotplot.js";
export { registerEcdf } from "./pipeline/register-ecdf.js";
export { registerEllipse } from "./pipeline/register-ellipse.js";
export { registerErrorbar } from "./pipeline/register-errorbar.js";
export { registerFunction } from "./pipeline/register-function.js";
export { registerHex } from "./pipeline/register-hex.js";
export { registerLinerange } from "./pipeline/register-linerange.js";
export { registerManual } from "./pipeline/register-manual.js";
export { registerRepel } from "./pipeline/register-repel.js";
export { registerMap } from "./pipeline/register-map.js";
export { registerPointrange } from "./pipeline/register-pointrange.js";
export { registerPolygon } from "./pipeline/register-polygon.js";
export { registerQq } from "./pipeline/register-qq.js";
export { registerQqLine } from "./pipeline/register-qq-line.js";
export { registerQuantile } from "./pipeline/register-quantile.js";
export { registerRaster } from "./pipeline/register-raster.js";
export { registerRug } from "./pipeline/register-rug.js";
export { registerSf } from "./pipeline/register-sf.js";
export { registerSfLabel } from "./pipeline/register-sf-label.js";
export { registerSfText } from "./pipeline/register-sf-text.js";
export { registerSmooth } from "./pipeline/register-smooth.js";
export { registerSpoke } from "./pipeline/register-spoke.js";
export { registerSummary } from "./pipeline/register-summary.js";
export { registerSummaryBin } from "./pipeline/register-summary-bin.js";
export { registerSummaryRolling } from "./pipeline/register-summary-rolling.js";
export { registerTile } from "./pipeline/register-tile.js";
export { registerUnique } from "./pipeline/register-unique.js";
export { registerViolin } from "./pipeline/register-violin.js";

// Data binding
export type { CellValue, Columns, ColumnTable, Discreteness, FieldType, Rows } from "./table.js";

// Runtime data-changing filters (interactive legends and linked views)
export type { RuntimeRowFilterClause, RuntimeRowFilterMode } from "./runtime-filter.js";

// Facet panel identity (typed and independent of display position)
export type {
  FacetPanelIdentity,
  FacetPanelRole,
  FacetPanelValueIdentity,
} from "./facet-identity.js";

// Scale state (decision 0002): persist it, then pass it back as `prevScales`
export { adoptScaleState, serializeScaleState } from "./scales/state.js";
export type { ScaleState, ScaleWarning, ScaleWarningCode } from "./scales/state.js";

// Trained scales
export type { BandScale, ColorScale, ContinuousScale, PositionScale } from "./scales/train.js";
export type { SequentialColorScale } from "./scales/color.js";
export type {
  Linetype,
  PointShape,
  ResolvedStyleScale,
  StyleOutput,
  StyleScale,
} from "./scales/style.js";

// Position scale transforms
export type { PositionTransformName } from "./scales/transform.js";

// Coordinate projectors
export type { CoordAxisProjector, PanelCoordProjector } from "./coord-projector.js";
export type { PolarBBox, PolarProjector, PolarReverse, PolarTheta } from "./coord-polar.js";

// Model-owned plot-pixel ↔ semantic projection
export type {
  AxisEditModel,
  ClientRect,
  NormalizedSpan,
  PlotRect,
  SemanticViewportAxisSelection,
  SemanticViewport,
  SemanticViewportDomains,
  SemanticViewportPanel,
  SemanticViewportSelection,
} from "./semantic-viewport.js";

// Theme registry
export type { ThemeTokens } from "./theme.js";

// Defaults of the edition that normalize() stamps on a spec (decision 0012)
export type { EditionDefaults } from "./editions.js";

// Codes of render-time errors, warnings, and advisories
export type {
  AdvisoryCode,
  CLIDiagnosticCode,
  DiagnosticCode,
  PipelineErrorCode,
  PipelineWarningCode,
} from "./diagnostics.js";

// Layout (decision 0003)
export type { TextMeasurer } from "./layout/measure.js";
export type { BandLabelMode } from "./layout/band-guide.js";
export type {
  AxisGuidePlan,
  AxisGuideTick,
  ColorbarGuidePlan,
  ColorbarGuideTick,
  ColorstepsGuidePlan,
  ColorstepsGuideStep,
  DiscreteGuideEntry,
  DiscreteGuidePlan,
  GuidePlan,
} from "./layout/temporal-guide.js";

// Pipeline
export { CANVAS_AUTO_THRESHOLD, PipelineError } from "./pipeline/public-api.js";
export { preparePipeline, prepareZoomPipeline, runPipeline } from "./pipeline/run-pipeline-full.js";
export type {
  Advisory,
  AxisValueFormatter,
  LayerBackend,
  MappedField,
  NamedData,
  PipelineWarning,
  RenderModel,
  ResolvedColorScale,
  RunOptions,
  ScaleDecision,
  ScaleDiagnostic,
  ScaleDiagnosticFix,
  TrainedScales,
  ScaleDomainSnapshot,
} from "./pipeline/public-api.js";

// Inspection candidates of a render model
export type { LineageRef, LineageStore } from "./identity.js";
export type { BatchInteractionMask, FocusedPrimitive } from "./interaction-mask.js";
export type {
  CandidateBuildFacts,
  CandidateFacts,
  CandidateGroup,
  CandidateInspectMode,
  CandidateMatch,
  CandidateRange,
  ResolvedCandidateInspectMode,
  CandidateStore,
  CanonicalAxisToken,
  TraversalDirection,
} from "./candidate-store.js";

// Scene
export type { SceneHeading } from "./scene-heading.js";
export type {
  GeometryBatch,
  GlyphsBatch,
  PathsBatch,
  PointsBatch,
  RectsBatch,
  Scene,
  SceneAxis,
  SceneDiscreteLegend,
  SceneLegend,
  SceneInteractiveStepsLegendEntry,
  SceneLegendEntry,
  SceneStepsLegendEntry,
  ScenePanel,
  SceneRampLegend,
  SceneStepsLegend,
  SceneTick,
  SegmentsBatch,
} from "./scene.js";

// SVG renderer (pure)
export { renderToSVGString } from "./render-svg-full.js";
export type { RenderSVGOptions } from "./render-svg.js";

// Resolved paint of a batch (#591)
export type { ResolvedGlow, ResolvedGradientPaint } from "./mark-paint.js";

// CLI (wrapped by @ggts-sh/cli)
export { runCLI } from "./cli.js";
export type { CLIIO } from "./cli.js";
