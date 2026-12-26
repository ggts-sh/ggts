---
"@ggts-sh/core": minor
"@ggts-sh/compose": minor
---

Move legend titles, guide overrides, and forced-identity legend domain computation downstream of scale training into `PlotLook`. Expand `PlotLook` and `SplitPlot.look` to `{ labs, theme, guides }`, remove `LAYOUT_LABELS` from `splitPlotLook`, enforce strict replace semantics in `withLook`, resolve legend titles once (`guide.title ?? labs[aesthetic] ?? humanizedField`) onto both legends and `RenderModel.guidePlans`, and cache the last resolved `(themeSpec, ThemeTokens)` pair on a prepared plot run across resizes.

Migration: none — additive (`PlotLook` and `SplitPlot.look` gain `guides`; `labs`, `theme`, and `guides` updates reuse prepared runs without retraining scales).
