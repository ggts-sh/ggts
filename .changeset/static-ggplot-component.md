---
"@ggts-sh/core": minor
"@ggts-sh/compose": minor
"@ggts-sh/svelte": minor
"@ggts-sh/react": minor
---

Add zero-interaction `GGPlotStatic` components to `@ggts-sh/svelte`, `@ggts-sh/svelte/lean`, `@ggts-sh/react`, and `@ggts-sh/react/lean`.

`GGPlotStatic` renders `spec`, prop-driven plots, and declarative child layers without loading the interaction runtime, candidate store, tooltip, legend controls, or export helpers. It supports `spec`, `data`, `aes`, `layers`, `width`, `height`, `theme`, `labs`, `edition`, `ariaLabel`, `onrender`, `children`, and `resetScales()`.

In `@ggts-sh/core`, `@ggts-sh/core/dom` exports `themeTokensToCss`, `themeTokensToCssVars`, `PlotThemeCssTokens`, `A11Y_TABLE_CAP`, `a11yMarkCount`, `a11yRows`, and `collectCanvasRowIndexes`, and `RenderModel.viewport` builds on first read through `installCandidates()`. In `@ggts-sh/compose`, `assemblePortableSpec` forwards `edition`.

Migration: <https://ggts.sh/guide/upgrading#rendermodel-viewport-requires-installcandidates>
