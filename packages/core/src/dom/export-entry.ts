/// <reference lib="dom" />
// @ggts-sh/core/export — browser SVG/PNG export entrypoint. Adapter
// exportSvg() and exportPng() methods load this entry on demand so initial
// chart bundles omit dom/client-export, render-svg, pipeline/run-scene,
// editions-slim, and theme-slim.
//
// @lifecycle-default experimental

export { exportPlotPng, exportPlotSvg } from "./client-export.js";
export type { ExportPngOptions, ExportSvgOptions, PlotExportInput } from "./client-export.js";
