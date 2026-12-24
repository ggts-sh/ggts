---
"@ggts-sh/core": patch
---

Layers of 2-D density bands and lines over the same rows compute the density one time. A chart with both layers over 10,000 points takes about 22 ms instead of 36 ms in Bun, and 29 ms instead of 48 ms in Node.
