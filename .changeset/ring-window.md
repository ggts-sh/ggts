---
"@ggts-sh/core": patch
---

An SVG map with many holes updates faster: the live SVG compares the holes of a layer once, not again for each shape. With 2,000 shapes and 12,000 holes, the patch of the shapes takes 0.2 ms instead of 13 ms when only the colors change.
