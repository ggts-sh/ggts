---
"@ggts-sh/spec": minor
"@ggts-sh/core": patch
---

Replace the `temporal-polyfill` runtime dependency with a built-in `Intl.DateTimeFormat` fallback, decouple lean ISO/config helpers from `temporal-parse.ts` and `scale-temporal-rules.ts`, and add an optional `resolveTemporalBound` hook on `structuralGateErrors` / `assertStructuralGate`. Full bundles and date-scale apps drop `temporal-polyfill` (~51 KB raw / ~17 KB gzip), and lean numeric bundles drop `temporal-parse.ts` and `temporal-parse-format.ts` (~7 KB raw / ~2.3 KB gzip).

Migration: none — additive.
