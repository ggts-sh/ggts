---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Make legend focus, stored emphasis, and stored selection faster on charts with many points. In Svelte, the overlay no longer makes DOM nodes for points that show no ring, and the list of focused keys is no longer a reactive proxy.
