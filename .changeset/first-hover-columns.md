---
"@ggts-sh/core": patch
---

The first hover, key press, or selection on a chart prepares the marks faster. It takes about 26 ms instead of 40 ms for 10,000 error bars, 48 ms instead of 73 ms for a stacked area with 100,000 points, and 9 ms instead of 17 ms for a ribbon with 20,000 points (in Node).
