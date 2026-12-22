---
"@ggts-sh/spec": patch
---

Report the errors of an invalid spec 30 to 190 times faster. Each data cell of an invalid spec caused a search of the whole schema, so one wrong `stat` took more than a second to report with 500 rows. The errors are unchanged.

Migration: none — internal performance optimization; no public API changes.
