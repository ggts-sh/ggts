---
"@ggts-sh/spec": minor
"@ggts-sh/core": minor
"@ggts-sh/compose": minor
"@ggts-sh/svelte": minor
"@ggts-sh/react": minor
"@ggts-sh/cli": minor
"@ggts-sh/skill": minor
---

Add `position="repel"` to text and label geoms with deterministic measured one-axis relaxation, optional leader segments, and reserved right-edge label gutters. Text and label geoms now support `stat="manual"`, including `fun="last"` for endpoint labels.

Migration: none — additive. Existing specs and layouts are unchanged unless they opt into `position="repel"`.
