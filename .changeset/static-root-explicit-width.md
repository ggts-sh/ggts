---
"@ggts-sh/svelte": patch
---

Set an explicit `width` on the `<GGPlot>` root for every numeric `width`, not only interactive or canvas plots. The root declares `container-type: inline-size`, which zeroes its intrinsic width, so a static plot collapsed to `0×0` under a global `svg { max-width: 100% }` rule such as Tailwind Preflight. Fixes #2084.
