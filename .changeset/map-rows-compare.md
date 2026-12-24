---
"@ggts-sh/compose": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

A parent update of a chart with `GeomMap` copies and compares the map rows faster. For a world map with 99,000 rows this work takes about 22 ms instead of 64 ms in Node, and 12 ms instead of 105 ms in Bun.
