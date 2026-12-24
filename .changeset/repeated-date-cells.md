---
"@ggts-sh/compose": patch
"@ggts-sh/spec": patch
---

Data with `Date` objects is converted to text faster. Dates on whole minutes share the text of their day and their time of day, so 100,000 dates take about 8 ms instead of 50 ms in Node. A parent update with equal columns does not copy the columns before it compares them.
