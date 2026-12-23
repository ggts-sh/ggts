---
"@ggts-sh/core": patch
---

Make the first hover on a chart 1.2 to 1.7 times faster. The sorted orders of all marks for keyboard moves are now built at the first use, not at the first hover. The same applies to charts with `key` or `identity`, which read the marks for each new model.

Migration: none.
