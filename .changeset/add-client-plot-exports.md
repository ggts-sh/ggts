---
"@ggts-sh/core": minor
"@ggts-sh/react": minor
"@ggts-sh/svelte": minor
---

Add client-side `exportSvg()` and `exportPng()` instance methods to `<GGPlot>` in both adapters. Exports re-render at optional dimensions, resolve host theme variables, omit interaction chrome and `data-export-exclude` elements, and rasterize PNGs at a configurable scale (default `2`).

Migration: none — additive client export APIs; existing plots require no changes.
