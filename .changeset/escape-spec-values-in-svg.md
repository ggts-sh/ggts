---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
---

The SVG text of `renderToSVGString()` and of the React chart escapes each value of a spec. Before, a spec from an untrusted source could add markup to the page through values such as `theme.ink`, a constant color, a shape in `scales.shape.range`, or a color of a gradient. Migration: none.
