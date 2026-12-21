---
"@ggts-sh/spec": minor
"@ggts-sh/core": minor
"@ggts-sh/svelte": minor
"@ggts-sh/react": minor
---

Add `halo`, `haloWidth`, and `haloColor` to text, label, and sf-text layers (#2094). Halos use SVG `paint-order="stroke"` with rounded joins; the default 3px stroke follows `theme.panel`, then `theme.paper`, then white for transparent themes. Portable specs, fluent builders, Svelte, and React all forward the same settings.

Migration: none — additive; halos remain off by default.
