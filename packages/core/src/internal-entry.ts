/**
 * `@ggts-sh/core/internal`: helpers for the other ggts packages. Not public API.
 *
 * Within one major version, only add names here. npm can install an older
 * adapter with a newer `@ggts-sh/core`.
 */
export { groupBatchesByPanel } from "./group-batches-by-panel.js";
export {
  collectInspectIntentDiagnostics,
  discreteColorFillDomainSizes,
  inspectAxisOnBarColDiagnostics,
  inspectAxisOnDistributionDiagnostics,
  inspectHighCardinalityDiagnostics,
  layerGeomsFromSpecLayers,
} from "./inspect-geom-advisories.js";
export type { BatchInteractionMask } from "./interaction-mask.js";
export { paintDefsSvg } from "./mark-paint.js";
export {
  pointShapeGeometry,
  pointShapePathD,
  resolveGlyphHalo,
  resolveGlyphMark,
  resolvePathMark,
  resolvePointMark,
  resolveRectMark,
  resolveSegmentMark,
} from "./mark-style.js";
export type { PointShapeGeometry } from "./mark-style.js";
export {
  batchGlowFilter,
  batchKindClass,
  dashString,
  formatFocusOpacity,
} from "./mark-svg-rules.js";
export { collectPaintResources, sceneChromeSVG, sceneLabel } from "./render-svg-chrome.js";
export { escapeXML, px } from "./render-svg-format.js";
export {
  labelBoxOrigin,
  paintFill,
  paintStroke,
  paintsGlyphBoxes,
  pathData,
} from "./render-svg-mark-helpers.js";
export { sceneToSVGString } from "./render-svg-scene.js";
export { planStrata } from "./strata.js";
export type { Stratum } from "./strata.js";
export { themeVar } from "./theme-resolve.js";
