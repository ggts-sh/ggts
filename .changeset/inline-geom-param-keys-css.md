---
"@ggts-sh/svelte": patch
"@ggts-sh/react": patch
---

Inline per-geom `PARAM_KEYS` in generated Svelte and React `<Geom*>` shells so consumer bundles exclude the 49-geom `GEOM_PARAM_KEYS` table, strip runtime CSS comments from Svelte `<style>` blocks, and compact `REACT_PLOT_CHROME_CSS` in `@ggts-sh/react`.

Migration: none — internal implementation.
