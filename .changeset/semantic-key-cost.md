---
"@ggts-sh/core": minor
"@ggts-sh/react": minor
"@ggts-sh/svelte": minor
---

Resolve the data keys of a chart with `key` (Svelte) or `identity` (React) faster, and without a text for each row. In `@ggts-sh/svelte`, the keys of replaced data no longer stay in memory for the life of the chart. If a chart gets an earlier data array again, its rows start without stored keys, as in `@ggts-sh/react`.

Migration: <https://ggts.sh/guide/upgrading#data-keys-resolve-by-row-number>
