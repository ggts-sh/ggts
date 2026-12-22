---
"@ggts-sh/spec": minor
"@ggts-sh/core": minor
"@ggts-sh/react": minor
"@ggts-sh/svelte": minor
"@ggts-sh/skill": patch
---

Add declarative `label`, `labelAlign`, `labelOffset`, and `halo` params to annotation-form rule, hline, and vline layers (#2096). Labels follow continuous, temporal, log, and discrete intercepts without manual opposite-axis coordinates, are clamped to panel bounds, and render through PortableSpec, fluent builders, React, Svelte, and headless SVG. The skill reference includes an observed-vs-projected recipe composed from ordinary rect, rule, line, and point layers.

Migration: none — additive; labels remain omitted by default.
