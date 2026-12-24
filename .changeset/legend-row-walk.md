---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
---

The first hover over a legend is faster. A layer now reads each source row and its key one time for all of its legends, not one time for each legend and aesthetic. The lists in the map that `buildLegendEntryKeyIndex` returns are no longer frozen; `keysForLegendEntry` and the legend events still give frozen lists.
