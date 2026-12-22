---
"@ggts-sh/spec": patch
---

Reuse bounded per-call parse results for repeated temporal strings during column inference and materialization. Parsed values, validity masks, failure order, and temporal decisions retain their existing behavior.

Migration: none — internal performance optimization; no public API changes.
