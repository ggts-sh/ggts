---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Resolve the data keys of a chart with `key` (Svelte) or `identity` (React) faster, and without a text for each row. In `@ggts-sh/svelte`, the keys of replaced data no longer stay in memory for the life of the chart. If a chart gets an earlier data array again, its rows start without stored keys, as in `@ggts-sh/react`.

Migration: in `@ggts-sh/core/interaction`, `priorKeys` of `resolveSemanticKeys` and `resolveSemanticKeysForPlot` is now a `Map` from row number to key, and the inputs `rowIdentity`, `dataToken`, and `specToken` are gone. Pass a new `Map` when the data or the spec is replaced.
