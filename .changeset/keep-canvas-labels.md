---
"@ggts-sh/react": patch
---

A chart with marks on canvas keeps its SVG axes, legends, and labels when an update does not change them. Before, each new data set made all of them again. In Chromium, an update of 5,000 points under 1,000 labels that stay the same takes 5 to 7 ms instead of 18 ms.

Migration: none — the same SVG.
