---
"@ggts-sh/spec": patch
---

The network lint rule compares layers over the same columns one time. With 3 point layers and 2 segment layers over 20,000 rows, lint takes 21 ms instead of 83 ms.
