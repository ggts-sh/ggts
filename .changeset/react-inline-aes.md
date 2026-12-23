---
"@ggts-sh/react": patch
---

Keep the chart when a parent render passes an equal inline `aes` or `layers` prop to `GGPlot`. Before, `aes={{ x: "displ", y: "hwy" }}` made a new object on each parent render, and the chart was built again. The comparison is the same as for child layers: `data` counts as equal only if it is the same object. If you change rows in place, pass a new array to update the chart.
