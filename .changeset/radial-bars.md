---
"@ggts-sh/core": patch
---

Bars on `coordRadial()` are laid out faster: the outline of each bar is written directly into arrays of the final size. A chart with 365 bars in 5 colors takes 7.4 ms instead of 12.7 ms in Node.
