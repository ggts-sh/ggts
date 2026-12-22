---
"@ggts-sh/core": patch
---

Cache emitted SVG chrome markup during live updates so unchanged grids, axes, titles, strips, and legends keep their DOM nodes instead of being reparsed and replaced.

Migration: none — internal performance optimization; no public API changes.
