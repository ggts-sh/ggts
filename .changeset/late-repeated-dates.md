---
"@ggts-sh/spec": patch
---

Date columns whose texts start to repeat after the first 256 values also parse each text about one time. A chart of 100,000 rows with 300 early days and then 50 stations for each day takes about 9 ms instead of 65 ms in Node.
