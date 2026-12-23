---
"@ggts-sh/core": patch
---

Make the first hover on a chart with one mark for each data row faster. The store that links marks to data rows now writes one map entry for each row, not three entries and a text.

Migration: none.
