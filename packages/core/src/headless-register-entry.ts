// @lifecycle-default experimental
/** Tree-shakeable registration families for `@ggts-sh/core/headless`. */
export { registerBasicAreas } from "./pipeline/register-basic-areas.js";
export { registerBasicBars } from "./pipeline/register-basic-bars.js";
export { registerBasicGlyphs } from "./pipeline/register-basic-glyphs.js";
export { registerBasicLines } from "./pipeline/register-basic-lines.js";
export { registerBasicPoints } from "./pipeline/register-basic-points.js";
export { registerBasicRects } from "./pipeline/register-basic-rects.js";
export { registerBasicSegments } from "./pipeline/register-basic-segments.js";
export { registerRepel } from "./pipeline/register-repel.js";
export { registerBinnedColor } from "./pipeline/register-color-binned.js";
export { registerIdentityColor } from "./pipeline/register-color-identity.js";
export { registerManualColor } from "./pipeline/register-color-manual.js";
export { registerDefaultOrdinalColor } from "./pipeline/register-color-ordinal-default.js";
export { registerOrdinalColor } from "./pipeline/register-color-ordinal.js";
export { registerSequentialColor } from "./pipeline/register-color-sequential.js";
export { registerFiniteStyle } from "./pipeline/register-style-finite.js";
export { registerNumericStyle } from "./pipeline/register-style-numeric.js";
export { registerContinuousLegend } from "./legend-register-continuous.js";
export { registerDiscreteLegend } from "./legend-register-discrete.js";
export { registerBandGuide } from "./layout/register-band-guide.js";
export { registerCoordTransform } from "./pipeline/register-coord-transform.js";
export { registerFacets } from "./pipeline/register-facets.js";
export { registerPolar } from "./pipeline/register-polar.js";
export { registerGeomBatch } from "./pipeline/geometry-registry.js";
export { registerStatFrame } from "./pipeline/frame-stats-registry.js";
