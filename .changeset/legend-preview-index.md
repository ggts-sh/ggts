---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

The first hover on a mark no longer lists the rows of every legend entry, unless the chart has a stepped legend. With 100,000 points and legend focus, the search for the mark takes about 95 ms instead of 170 ms.

The experimental function `createLegendMarkPreview` now takes this list as a function, and calls it only if it needs the list.
