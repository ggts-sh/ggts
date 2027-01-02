---
"@ggts-sh/react": minor
"@ggts-sh/core": patch
"@ggts-sh/skill": patch
---

Export `CoordCartesian`, `CoordEqual`, and `CoordTransform` from `@ggts-sh/react` and `@ggts-sh/react/lean`, matching `@ggts-sh/svelte`. Type the `value` prop of React `Coord` as `CoordSpec | "flip"`. Re-export `CoordSpec` and `CoordTransformOptions` from `@ggts-sh/react` and `@ggts-sh/react/lean`. Drop the Svelte-only label from the unregistered coordinate transform error and note React `<CoordTransform>` self-registration in the skill reference.

Migration: none — additive.
