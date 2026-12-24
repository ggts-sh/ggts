---
"@ggts-sh/spec": patch
---

`validate()` with lint reads a date column one time, also with a time zone, and two lint rules do less work for each row. A line over 100,000 days with a time zone takes 16 ms instead of 60 ms in Node. The errors and advisories do not change.
