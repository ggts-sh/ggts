---
"@ggts-sh/core": patch
---

An interactive chart finds the row keys of its marks without all facts of each mark. For 100,000 points this step takes about half the time (15 ms instead of 29 ms in Node, 17 ms instead of 35 ms in Bun), after the first render, new data, and each zoom step.
