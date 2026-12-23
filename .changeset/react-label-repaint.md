---
"@ggts-sh/react": patch
---

Change the `ariaLabel` of a chart without a new paint of its marks. Before, a canvas chart drew every mark again when only the label changed.

Migration: none — internal performance improvement.
