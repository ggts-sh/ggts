---
"@ggts-sh/react": patch
---

Draw SVG charts in the browser about twice as fast. A client mount wrote the complete SVG two times, and each new model rewrote the ids of all marks and cleared the opacity of all marks. Server rendering and hydration do not change.
