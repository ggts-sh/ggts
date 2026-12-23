---
"@ggts-sh/core": patch
---

Find the closest point of a line in a gap of the data without a scan of every mark. The default hover search has no limit along x, so on a line with 128,000 points each pointer move in a gap took 8 ms. It now takes 0.02 ms.

Migration: none — internal performance improvement.
