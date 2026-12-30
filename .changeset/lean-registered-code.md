---
"@ggts-sh/core": patch
"@ggts-sh/svelte": patch
"@ggts-sh/react": patch
---

Load band-axis tick layout, forced identity legends, and facet row partitioning only in builds that register them. A lean scatter chart shrinks by about 2 KB gzip. Charts, errors, and the registration API do not change.

Migration: none.
