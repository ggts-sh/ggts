---
"@ggts-sh/spec": patch
---

Collect tier-1 schema validation errors from the compiled `$defs` node table in `generated/plot-spec-validator.ts` instead of loading `PlotSpecSchema`, all 49 layer schemas, and `typebox/schema` at runtime inside `validate()`.

Migration: none — internal implementation.
