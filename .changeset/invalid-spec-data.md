---
"@ggts-sh/spec": patch
---

Report the errors of an invalid spec without a slow walk of its valid data. With 10,000 rows and one wrong `stat`, the report is 30 times faster. An empty slot in a column array (`[1, , 3]`) is now accepted in an invalid spec, as it already was in a valid one. All other errors are unchanged.

Migration: none — internal performance optimization; no public API changes.
