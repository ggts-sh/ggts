---
"@ggts-sh/core": minor
---

Move key-order-independent `ScaleState` equality helpers and latched one-time warning reporting into the scale-state module, cache clean post-warning runs across zoom resets in `prepareZoomPipeline`, avoid false re-prepares on pinned-mode and data-mode `palette-exhausted` runs, widen `prepareZoomPipeline` to accept `SpecInput | PortableSpec` and `Omit<UnsizedRunOptions, "baselineDomains" | "baselineScales">`, allow optional per-call `measureText` and `canvasThreshold` overrides on `PlotAtSize`, and remove the unused experimental `trainZoomBaseline` export.

Migration: <https://ggts.sh/guide/upgrading#replace-trainzoombaseline-with-preparezoompipeline>
