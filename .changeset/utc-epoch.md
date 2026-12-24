---
"@ggts-sh/spec": patch
"@ggts-sh/core": patch
---

Date texts are converted to numbers faster in Chrome and Node. In Node, a line chart of 10,000 different timestamps takes about 10 ms instead of 19 ms, and one of 100,000 takes 80 ms instead of 156 ms.
