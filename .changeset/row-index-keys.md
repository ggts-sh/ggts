---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

An interactive chart without an `id` column uses the index of each row as its key. It no longer copies each complete row to find that index: for 10,000 rows with 30 fields, this step takes 2 ms instead of 30 ms in Node on the first render and for new data. In React, a parent render with inline `inspect` or `select` options also keeps these keys.
