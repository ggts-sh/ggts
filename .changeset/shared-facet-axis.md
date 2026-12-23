---
"@ggts-sh/core": patch
---

Facets with free scales lay out equal category axes once instead of once for each panel. A chart with 25 panels and 50 categories builds about five times faster with `scales: "free"` or `scales: "free_y"`.

Migration: none.
