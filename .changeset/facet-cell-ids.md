---
"@ggts-sh/core": patch
---

Charts with facets by a number or a boolean, such as one panel for each year, draw faster: the rows are split into panels without a text for each row. With 100,000 rows, a histogram in 12 panels takes 10 ms instead of 22 ms in Node, and a grid of two number fields 14 ms instead of 36 ms.
