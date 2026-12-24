---
"@ggts-sh/core": patch
---

An SVG map with many holes updates faster: the live SVG compares the holes of a layer once, not again for each shape. With 2,000 shapes and 12,000 holes, an update of the colors takes 1 ms instead of 15 ms in Node.
