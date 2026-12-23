---
"@ggts-sh/svelte": patch
---

Make hover on SVG charts independent of the number of marks. Each pointer move made Svelte check every mark for a change, also when a hover cannot mute any mark. On a chart with 16,000 SVG points, a move now takes about 2.5 ms instead of 17 ms.

Migration: none.
