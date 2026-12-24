---
"@ggts-sh/core": patch
---

Charts whose group, color, fill, or category column has missing values draw faster. One missing value made the chart build a text for each row to find its group. With 100,000 rows, bars over a text column with missing values take 6 ms instead of 19 ms in Node, and box plots 12 ms instead of 24 ms. Groups by date and by columns with mixed types gain in the same way.
