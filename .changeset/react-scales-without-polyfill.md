---
"@ggts-sh/core": minor
"@ggts-sh/react": minor
---

A React scale component without dates, such as `<ScaleColorBrewer>`, no longer adds the Temporal polyfill. A chart with such a scale is about 46 KB smaller after gzip, and its date labels stay the same. `@ggts-sh/core` exports the new function `installTemporalWithoutPolyfill()`. A chart that sets a time zone other than UTC, for example with `<ScaleColorContinuous timezone="Europe/Berlin">`, can need one call to `installTemporal()`. An error about a time zone on a color, size, or alpha scale now names the time zone and the cause.

Migration: <https://ggts.sh/guide/upgrading#time-zones-without-a-date-scale-component-in-react>
