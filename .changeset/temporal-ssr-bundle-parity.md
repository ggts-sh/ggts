---
"@ggts-sh/core": minor
"@ggts-sh/react": minor
"@ggts-sh/svelte": minor
"@ggts-sh/skill": patch
---

Stop installing the temporal runtime on module load of `@ggts-sh/react` and `@ggts-sh/svelte` temporal scale shells. Each date scale component calls `installTemporal()` when it renders, so unbundled SSR and bundled builds produce identical axes for date-like and ISO columns. Add the `temporal-runtime-missing` advisory in `@ggts-sh/core` naming `installTemporal()` when an auto-detected ISO date or date-like string column renders without the temporal runtime. Update the skill temporal-scales note to match render-time installation.

Migration: <https://ggts.sh/guide/temporal-scales#load-the-date-code>
