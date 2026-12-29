/// <reference lib="dom" />
// @ggts-sh/core/dom — Host DOM entrypoint: canvas batch renderers (decision
// 0006 strata recipes) and shared static/interactive host helpers.
// Browser-only for canvas/DOM observers; renderToSVGString never touches this
// module (always all-SVG).
//
// Lifecycle (Hadley lesson 13; meanings in CONTRIBUTING.md): tags collected
// into lifecycle.json by scripts/gen-lifecycle.ts.
// @lifecycle-default experimental
//
// Implementation split (same package surface):
//   canvas-dom.ts      — cssColorResolver / sizeCanvasForDpr / drawClippedToPanel
//   canvas-entry.ts    — @ggts-sh/core/canvas lazy-loaded canvas drawer entrypoint
//   canvas-marks*.ts   — mark drawers by kind + drawBatch + focus mask helpers
//   canvas-registry.ts — registerCanvasPainter / getCanvasPainter
//   canvas.ts          — groupBatchesByPanel + drawStratum
//   focus-order.ts  — reorderFocusItems
//   observe.ts      — observeContainerWidth / observeThemeChanges
//   paint-ledger.ts — createPaintLedger / isPlotReady
//   tooltip-card.ts — tooltip card placement in the top layer
//   ../host-chrome.ts — themeTokensToCss / themeTokensToCssVars (shared with interaction)
//   ../canvas-a11y.ts — a11yMarkCount / a11yRows / collectCanvasRowIndexes (shared with interaction)

export { cssColorResolver, drawClippedToPanel, sizeCanvasForDpr } from "./canvas-dom.js";
export type { ColorResolver } from "./canvas-dom.js";

export { exportPlotPng, exportPlotSvg } from "./client-export.js";
export type { ExportPngOptions, ExportSvgOptions, PlotExportInput } from "./client-export.js";

export { drawBatch } from "./canvas-marks.js";
export type { CanvasFocusPresentation, PrimitiveFocusMask } from "./canvas-marks.js";

export { paintStratum } from "./canvas-paint.js";

export { getCanvasPainter, registerCanvasPainter } from "./canvas-registry.js";
export type { CanvasPainter } from "./canvas-registry.js";

export { drawStratum } from "./canvas.js";

export { reorderFocusItems } from "./focus-order.js";
export type { FocusReorderItem } from "./focus-order.js";

export { observeContainerWidth, observeThemeChanges } from "./observe.js";

export { createPaintLedger, isPlotReady } from "./paint-ledger.js";
export type { PaintLedger, PlotReadyInput } from "./paint-ledger.js";

export { attachTooltipCard } from "./tooltip-card.js";
export type { TooltipCard, TooltipCardTarget } from "./tooltip-card.js";

export { themeTokensToCss, themeTokensToCssVars } from "../host-chrome.js";
export type { PlotThemeCssTokens } from "../host-chrome.js";

export {
  A11Y_TABLE_CAP,
  a11yMarkCount,
  a11yRows,
  collectCanvasRowIndexes,
} from "../canvas-a11y.js";
