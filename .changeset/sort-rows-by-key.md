---
"@ggts-sh/core": patch
---

A line, area, ribbon, or step layer draws faster when its rows are not in x order. A line of 100,000 rows took 36 ms before and takes 12 ms now in Bun. Loess and rolling summaries of such rows gain as much. The first key press or brush move on 100,000 marks took 30 ms before and takes 8 ms now.
