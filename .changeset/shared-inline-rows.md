---
"@ggts-sh/spec": patch
---

`validate()` and `lintSpec()` read inline rows one time when several layers share the same rows array. Before, only a named dataset had this advantage. With 8 layers over 10,000 shared rows, `validate()` with lint takes about 18 ms instead of 30 ms. The row and byte limits count as before.

Migration: none — internal performance improvement.
