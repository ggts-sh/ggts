---
"@ggts-sh/core": patch
---

Find the mark under the pointer faster. Hover queries now skip marks that cannot match: map shapes and tiles away from the pointer, and long lines whose bounding box crosses the search radius. A chart with a filled band searches a narrow radius first, as other charts do. The results are unchanged.

Migration: none — internal performance optimization; no public API changes.
