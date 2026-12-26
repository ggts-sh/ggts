---
"@ggts-sh/core": minor
---

Move key-order-independent `ScaleState` equality helpers and latched one-time warning reporting into the scale-state module. `TrainResult` now includes required `hasLatchedWarning: boolean`, and `ColorScale` includes optional `hasLatchedWarning?: boolean`.

In `prepareZoomPipeline`, avoid false re-prepares on pinned-mode and data-mode `palette-exhausted` runs, and cache clean post-warning runs so zoom resets #2 and later reuse them.

Widen `prepareZoomPipeline` (and its returned `zoomed` callback argument) to accept `SpecInput | PortableSpec` and all `RunOptions` except `width`, `height`, `baselineDomains`, and `baselineScales`. The size function returned by both `preparePipeline` and `prepareZoomPipeline` now accepts optional per-call `measureText` and `canvasThreshold` overrides.

Remove the unused experimental `trainZoomBaseline` export.

Migration: <https://ggts.sh/guide/upgrading#replace-trainzoombaseline-with-preparezoompipeline>
