---
"@ggts-sh/core": patch
---

The first hover on density curves, violins, smooth lines, quantile lines, and ECDFs is about twice as fast. The marks of a curve share most of their values, and the hover index now resolves these once for each layer and group instead of once for each vertex.

Migration: none.
