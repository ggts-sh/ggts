---
"@ggts-sh/core": minor
"@ggts-sh/svelte": minor
"@ggts-sh/react": minor
"@ggts-sh/skill": patch
---

Add the `@ggts-sh/core/export` subpath export (`exportPlotSvg`, `exportPlotPng`, and export types) and load it on demand from `<GGPlot>` `exportSvg()` and `exportPng()` in `@ggts-sh/svelte` and `@ggts-sh/react` so initial chart bundles omit `dom/client-export`, `render-svg`, `pipeline/run-scene`, `editions-slim`, and `theme-slim`.

`<GGPlot>` `exportSvg()` now returns `Promise<string>` instead of `string`. Update callers to `await plot.exportSvg(...)`. Both `exportSvg()` and `exportPng()` capture plot input before the dynamic import, so calling either without a rendered plot root rejects with `"Plot export requires a rendered plot."`. `@ggts-sh/core/dom` keeps re-exporting `exportPlotSvg` and `exportPlotPng`.

Update `@ggts-sh/skill` references and package READMEs to document the async export methods and `@ggts-sh/core/export`.

Migration: <https://ggts.sh/guide/upgrading#async-exportsvg-and-exportpng>
