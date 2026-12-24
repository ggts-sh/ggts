---
"@ggts-sh/core": patch
---

The first hover builds only the search trees that the inspection mode reads. On a line with points (40,000 marks), the first hover takes about 23 ms instead of 32 ms in Bun, and 31 ms instead of 41 ms in Node.
