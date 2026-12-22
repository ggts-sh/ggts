---
"@ggts-sh/core": patch
---

Lay out facet panels that share both position scales and a cell size once, instead of once for each panel. Faceted plots with fixed scales and a category or date axis render faster as the number of panels grows.

Migration: none — internal performance optimization; no public API changes.
