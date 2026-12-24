---
"@ggts-sh/core": patch
---

The first hover does not index the axis values of all marks. Only the first group of marks that share an axis value does. On 100,000 points, the first hover takes about 70 ms instead of 110 ms in Node.
