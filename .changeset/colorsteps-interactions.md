---
"@ggts-sh/core": minor
"@ggts-sh/svelte": minor
"@ggts-sh/react": minor
"@ggts-sh/skill": minor
---

Add `focus` and `filter` host interactions to `<GuideColorsteps>` in Svelte and React (#2097). Binned colorsteps now preview and commit emphasis for rows in the selected bin, highlight the containing bin when a mark is inspected, support keyboard and linked-controller interaction, and filter rows by serializable numeric bin ranges. Continuous colorbar ramps remain static and retain `INTERACTION_LEGEND_DISCRETE_ONLY`.

Migration: none — the guide props are additive. `LegendFilterClause` now optionally carries `bins` for colorsteps; discrete clauses continue to carry only `values`.
