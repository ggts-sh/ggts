---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Thin high-cardinality band axes as one unit: when label layout hides a category's label, omit its grid line, tick group, and standalone SVG `<title>` too. Retained ticks keep their complete label in `<title>` for assistive technology, and the semantic guide plan still contains every category. Axis DOM now scales with the labels that fit the panel rather than the number of categories.
