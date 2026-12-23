---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

A new chart size keeps the row keys, masks, legend index, and interval rows of its marks. A chart with a selection, an emphasis, a stored interval, or a legend focus now takes about as long to resize as a chart without one. A shared controller also keeps its list of intervals until an interval changes, so a new selection or emphasis does not evaluate a stored interval again.
