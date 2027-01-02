---
"@ggts-sh/react": minor
"@ggts-sh/core": patch
"@ggts-sh/skill": patch
---

Export `CoordCartesian`, `CoordEqual`, and `CoordTransform` from `@ggts-sh/react` and `@ggts-sh/react/lean`, matching `@ggts-sh/svelte`. Type the `value` prop of React `Coord` as `CoordSpec | "flip"`. Re-export `CoordSpec` and `CoordTransformOptions` from `@ggts-sh/react` and `@ggts-sh/react/lean`. Update the unregistered coordinate transform error and skill registration reference to include React `<CoordTransform>`.

Migration: none — additive.
