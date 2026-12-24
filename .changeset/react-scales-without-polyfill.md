---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
---

A React scale component without dates, such as `<ScaleColorBrewer>`, no longer adds the Temporal polyfill. A chart with such a scale is about 46 KB smaller after gzip, and its date labels stay the same. `@ggts-sh/core` exports the new function `installTemporalWithoutPolyfill()`. Migration: if a chart sets a time zone other than UTC in the `scales` prop, has no date scale component, and must run in a browser without `Temporal`, call `installTemporal()` once before you mount the chart.
