---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Change the zoom of a chart with half of the work. Each zoom step computed the complete unzoomed chart too, only to know the domains for a reset. That run now happens one time, and again when the data, the size, or a legend filter changes. For 100,000 points a later zoom step computes in about 21 ms instead of 38 ms.

Migration: none — internal performance improvement.
