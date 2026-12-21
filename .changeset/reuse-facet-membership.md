---
"@ggts-sh/core": patch
---

Reuse facet row membership and global source-row preparation for layers that share the same unfiltered table. Each layer still materializes its own panel subset, so custom geometries cannot expose frame mutations to sibling layers.

Migration: none — internal performance optimization; no public API changes.
