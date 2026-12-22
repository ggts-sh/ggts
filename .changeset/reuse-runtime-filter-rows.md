---
"@ggts-sh/core": patch
---

Reuse runtime filter row membership for layers sharing a stable source and identical clauses. Each layer still materializes its own filtered subset, and dataset binding invalidates reuse so caller mutations retain their existing behavior.

Migration: none — internal performance optimization; no public API changes.
