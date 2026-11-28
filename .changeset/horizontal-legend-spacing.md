---
"@ggts-sh/spec": minor
"@ggts-sh/core": minor
"@ggts-sh/skill": patch
---

Prevent horizontal discrete legend label-to-swatch collisions on non-Helvetica fonts and Unicode symbol labels: add `GuideThemeSpec.itemGap` (default `>= 16px` and `>= 2.5 * keyGap`) for horizontal inter-item spacing, apply a conservative font-family width profile in `MetricsTableMeasurer` when `theme.fontFamily` is not Helvetica, Arial, or Roboto Condensed, and set `1.0 em` advances for Unicode Geometric Shapes (`U+25A0`–`U+25FF`) and unmapped non-ASCII symbols in `FONT_METRICS`.

Migration: none — additive.
