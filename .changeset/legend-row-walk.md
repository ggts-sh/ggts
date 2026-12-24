---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
---

The first hover over a legend is faster. A layer now resolves the key of each source row one time for all of its legends, and reads a field one time for a legend that shows it with two aesthetics. The lists in the map that `buildLegendEntryKeyIndex` returns are no longer frozen; `keysForLegendEntry` and the legend events still give frozen lists.
