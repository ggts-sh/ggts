---
"@ggts-sh/svelte": patch
"@ggts-sh/react": patch
---

Build the index from legend entries to data keys only when the reader first uses a legend entry or a mark. Before, `@ggts-sh/svelte` built it for each new model of a chart with `key` and a legend, and `@ggts-sh/react` built it for each new model of a chart with legend focus or a legend filter. A legend filter in `@ggts-sh/react` no longer builds it at all.

Migration: none.
