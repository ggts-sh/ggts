---
"@ggts-sh/spec": patch
"@ggts-sh/core": patch
---

Replace the `temporal-polyfill` runtime dependency with a built-in `Intl.DateTimeFormat` fallback and split lean ISO/config helpers out of `temporal-parse.ts` and `scale-temporal-rules.ts`. Full bundles and date-scale apps drop `temporal-polyfill` (~51 KB raw / ~17 KB gzip), and lean numeric bundles drop `temporal-parse.ts` and `temporal-parse-format.ts` (~7 KB raw / ~2.3 KB gzip).

Migration: none.
