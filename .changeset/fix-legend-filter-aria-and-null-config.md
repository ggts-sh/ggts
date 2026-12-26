---
"@ggts-sh/core": patch
"@ggts-sh/svelte": patch
---

Guard runtime `null` capability inputs in `normalizeInteractionConfig` and use `entry.fullLabel ?? entry.label` for Svelte legend-filter checkbox accessible names.
