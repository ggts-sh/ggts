---
"@ggts-sh/spec": patch
---

Lint temporal specs about twice as fast. Validation now keeps the timestamps that it parses to find the column type, and the lint rules for period totals and for a sparse temporal start use them instead of parsing the column again.

Migration: none — internal performance optimization; no public API changes.
