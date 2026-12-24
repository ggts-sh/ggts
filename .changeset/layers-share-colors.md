---
"@ggts-sh/core": patch
---

Layers that map the same columns read the color values and derive the groups one time. A chart with 3 line layers over 100,000 rows takes 8 to 20% less time.
