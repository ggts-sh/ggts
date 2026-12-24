---
"@ggts-sh/spec": patch
"@ggts-sh/core": patch
---

Date texts are converted to numbers faster. In Node, a line chart of 10,000 different timestamps takes about 12 ms instead of 15 ms, and one of 100,000 takes 117 ms instead of 164 ms.
