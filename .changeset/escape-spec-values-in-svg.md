---
"@ggts-sh/core": patch
---

`renderToSVGString()` escapes each text value of a spec. Before, a spec from an untrusted source could add markup to the SVG through values such as `theme.ink`, `params.shape`, or `guides.color.direction`. Migration: none.
