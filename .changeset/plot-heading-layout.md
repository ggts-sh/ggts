---
"@ggts-sh/spec": minor
"@ggts-sh/core": minor
"@ggts-sh/compose": minor
"@ggts-sh/svelte": minor
"@ggts-sh/react": minor
"@ggts-sh/cli": minor
"@ggts-sh/skill": minor
---

Add `theme.titlePosition` and `theme.captionPosition` with `"plot" | "panel"` alignment, plus `theme.captionAlign: "left" | "right"`. Web-native captions default to the left; print-parity themes keep right alignment. Titles, subtitles, and captions now wrap losslessly into measured SVG lines at narrow widths, with matching layout space in headless, React, and Svelte rendering.

Migration: https://ggts.sh/guide/upgrading
