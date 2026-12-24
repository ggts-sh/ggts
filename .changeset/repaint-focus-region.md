---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

A canvas chart of points, bars, or tiles draws only the region around the marks whose focus changed, not all its marks. With an active legend entry in Svelte, a hover over 10,000 points paints in 3 ms instead of 14 ms in Chromium, and in 6 ms instead of 27 ms in WebKit. The same applies to `muteSiblings` on canvas bars and tiles in both packages.
