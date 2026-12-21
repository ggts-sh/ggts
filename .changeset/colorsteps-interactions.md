---
"@ggts-sh/core": minor
"@ggts-sh/svelte": minor
"@ggts-sh/react": minor
"@ggts-sh/skill": minor
---

Add `focus` and `filter` host interactions to `<GuideColorsteps>` in Svelte and React (#2097). Binned colorsteps preview and commit emphasis for rows in the selected bin, highlight the containing bin on mark hover without requiring `<Inspect>`, support keyboard and linked-controller interaction, and filter rows by serializable numeric bin ranges. Automatically trained bins stay stable as filters change the visible rows, and `GeomBin2d` supports emphasis and filtering by post-stat `count`. Continuous colorbar ramps remain static and retain `INTERACTION_LEGEND_DISCRETE_ONLY` for both focus and filter.

Migration: none — additive; the guide props are optional. `LegendFilterClause` now optionally carries `bins` for colorsteps and `source: "stat"` for aggregate fields; discrete clauses continue to carry only `values`.
