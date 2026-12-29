/// <reference lib="dom" />
// @ggts-sh/core/canvas — Canvas mark drawers and eager registration.
// Framework hosts import this subpath on demand when a canvas stratum appears;
// call registerCanvas() once at startup to paint canvas strata synchronously.
//
// Lifecycle (Hadley lesson 13; meanings in CONTRIBUTING.md): tags collected
// into lifecycle.json by scripts/gen-lifecycle.ts.
// @lifecycle-default experimental

export { cssColorResolver, drawClippedToPanel, sizeCanvasForDpr } from "./canvas-dom.js";
export type { ColorResolver } from "./canvas-dom.js";

export { drawBatch } from "./canvas-marks.js";
export type { CanvasFocusPresentation, PrimitiveFocusMask } from "./canvas-marks.js";

export { paintStratum, registerCanvas } from "./canvas-paint.js";

export { drawStratum } from "./canvas.js";
