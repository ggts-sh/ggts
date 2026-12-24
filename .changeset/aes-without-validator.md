---
"@ggts-sh/spec": patch
---

`import { aes }` from `@ggts-sh/spec`, `@ggts-sh/svelte`, or `@ggts-sh/react` no longer puts the spec validator in the bundle. A chart that uses `aes` is about 111 KB smaller after gzip. The date helpers (`ymd()`, `parseTemporalFormat()`, `fromEpochSeconds()`, …) no longer add the Temporal polyfill, which saves about 46 KB. Migration: none.
