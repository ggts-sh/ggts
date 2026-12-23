---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Report equal and invalid row keys to `ondiagnostic` again when a new chart size shows rows that were hidden before, for example labels with `checkOverlap`. In 0.58.1, the chart gave no reason why a row with such a key has no interaction.

When a new size shows other rows, the chart checks all its row keys again. It then repeats earlier reports, and an error of the key function arrives at the new size, as in 0.58.0. When a new size shows the same rows, the chart checks and reports nothing again, as in 0.58.1.

`@ggts-sh/core/interaction` has a new function, `sameSourceRows`. It tells whether two sizes of one chart show the same rows. It replaces the option `keepPriorKeys` of `resolveSemanticKeysForPlot`, which is gone.

Migration: none — internal change of an experimental function.
