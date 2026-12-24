---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Charts draw and update with less work, and the picture does not change. For an SVG line chart with 30,000 points, the script time falls from about 14 ms to 9 ms for the first drawing and from about 9 ms to 5 ms for an update. The core entries are 3 to 7% smaller after compression.

A live SVG chart now keeps its axis, grid, and title elements when an update changes only their positions or text.

Migration: none — internal performance work.
