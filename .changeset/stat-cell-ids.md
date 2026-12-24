---
"@ggts-sh/core": patch
---

Bars that count rows, `geomCount()`, summaries, violins, and hexagons group their rows faster: the statistics give each value a number and no longer make a text for each row. With 100,000 rows, `geomCount()` over 30,000 places takes 28 ms instead of 48 ms in Node, and hexagons take 12 ms instead of 18 ms.

`geomCount()` also no longer joins two places when their x and y texts contain `|`, such as `"a|b"` with `"c"` and `"a"` with `"b|c"`.
