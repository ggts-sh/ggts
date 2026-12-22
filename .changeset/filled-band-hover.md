---
"@ggts-sh/core": patch
---

Make hover faster on charts with many marks. The search now examines only the marks and vertices near the pointer in three more cases: stacked areas whose groups have different x values, ribbons and shapes in `x`, `y`, and `xy` mode, and paths, curves, and networks in the default mode. The result of each query is the same.

Migration: none.
