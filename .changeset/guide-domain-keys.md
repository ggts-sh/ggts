---
"@ggts-sh/spec": patch
---

`lintSpec()` and `validate(spec, { lint: true })` are faster for charts that map one category column to a color and to a shape, line type, or line width: the lint rule for separate legends makes the key of each category once, not once for each row. With 100,000 rows, `validate` takes 7 ms instead of 12 ms.
