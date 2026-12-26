---
"@ggts-sh/compose": patch
"@ggts-sh/core": patch
"@ggts-sh/svelte": patch
---

Guard runtime `null` interaction inputs in `normalizeInteractionConfig` and `resolveInteractionScope`, and use `entry.fullLabel ?? entry.label` for Svelte legend-filter checkbox accessible names.
