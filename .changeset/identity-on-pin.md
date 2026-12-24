---
"@ggts-sh/svelte": patch
---

The first hover after a parent update no longer walks over all rows. Only a pinned tooltip needs the identity of the rows, so the chart now reads it when you pin. With 100,000 rows, that hover takes 1.0 ms instead of 9.5 ms.
