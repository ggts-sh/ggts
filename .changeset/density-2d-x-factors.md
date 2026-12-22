---
"@ggts-sh/core": patch
---

Compute two-dimensional density contours about three times faster. The kernel now computes the x part and the y part of each sample once for each grid line, instead of the x part again for every grid cell. The surface is unchanged bit for bit.

Migration: none — internal performance optimization; no public API changes.
