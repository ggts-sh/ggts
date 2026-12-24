---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

A canvas chart draws opaque lines with more than 2,000 points in less time. For three lines with 10,000 points each, an update falls from about 26 ms to 18 ms. A few pixels at the edge of such a line can get a slightly different shade.

Migration: none — internal performance work.
