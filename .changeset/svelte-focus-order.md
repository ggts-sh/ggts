---
"@ggts-sh/svelte": patch
---

Fix slow focus changes on SVG charts with many marks. When a legend entry, a selection, or another focus moved, the time grew with the square of the number of marks. Now it grows with the number of marks. Focused marks still paint last. This is also true for HTML from the server.
