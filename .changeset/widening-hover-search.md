---
"@ggts-sh/core": patch
---

Make hover faster on charts with more than 4,096 marks when the pointer is near a group of marks but not on it. The search now widens its radius in steps, so it reads only the marks near the closest one. The result of each query is the same.

Migration: none.
