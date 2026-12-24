---
"@ggts-sh/core": patch
---

When the focus changes on a canvas chart of points, only the points near the change are drawn, not all points of the layer. A hover over 30,000 points with an active legend entry paints in 10 ms instead of 21 ms in Firefox, in 14 ms instead of 20 ms in WebKit, and in 5.5 ms instead of 7 ms in Chromium.
