---
"@ggts-sh/spec": patch
"@ggts-sh/core": patch
---

Unify scale-temporal validation rules behind a single polyfill-free, TypeBox-free module in `@ggts-sh/spec` (removing `validate-data-checks-temporal.ts` and `validate-data-checks-color-temporal.ts`), align core style-scale partial-invalid censored `temporalKind` checks and tier-2 validator parity across position, color, and numeric-style scales, avoid duplicating `scale-type-mismatch` on malformed temporal binned breaks, and pass resolved CLI `--data` named datasets into `lintSpec`.

Migration: none — internal consolidation and validation/CLI parity fixes.
