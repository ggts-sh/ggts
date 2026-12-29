/// <reference lib="dom" />
// @ggts-sh/core/export — browser SVG/PNG export entrypoint. Adapter
// exportSvg() and exportPng() methods load this entry on demand so initial
// chart bundles omit dom/client-export, render-svg, pipeline/run-scene,
// editions-slim, theme-slim, and (in Svelte) render-svg-marks and
// render-svg-scene.
//
// @lifecycle-default experimental

export { exportPlotPng, exportPlotSvg } from "./client-export.js";
export type { ExportPngOptions, ExportSvgOptions, PlotExportInput } from "./client-export.js";
