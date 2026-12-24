---
"@ggts-sh/core": patch
---

An update of boxed labels (`geom_label`) and of labels with leader lines keeps their SVG elements and writes only the values that differ. If a tenth of 2,000 labels moves, an update in React takes 7 ms instead of 41 ms in Chromium.
