---
"@ggts-sh/core": patch
"@ggts-sh/svelte": patch
"@ggts-sh/react": patch
---

Fix hovering a `segment` mark so it no longer paints a hollow `gg-hover-ring` at the geometric midpoint of the stem, where no data vertex exists (#2085). `hoverChromeForKind("segments")` now returns `"none"`, matching `presentationChromeForKind("segments")`, so lollipop, dumbbell, and milestone-stem layers draw no hover chrome, like rects and other region marks, instead of a floating point ring. The function now derives its result from `presentationChromeForKind` so the hover and selection chrome mappings cannot drift apart again; open path strokes and a missing kind keep their ring.

Migration: none.
