---
"@ggts-sh/react": patch
---

Fix a complete redraw for each parent render when `<Inspect>` has an inline `content` function. The chart now keeps its model and its canvas, does not call `onrender` again, and the tooltip uses the newest function. An inline `identity` function that gives the same keys no longer rebuilds the marks for inspection and selection.
