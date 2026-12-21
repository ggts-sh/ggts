---
"@ggts-sh/react": patch
---

Stop repainting every canvas mark on each pointer move when `muteSiblings` is set and the pointer crosses points, paths, segments, or glyphs in `@ggts-sh/react`. The host applied the option to every mark kind, where the Svelte host and the `InspectOptions` documentation apply it to sibling bars and columns only. On 100,000 points, a hover move went from 70 ms to 0.9 ms in a headless Chromium test. Hovering those marks with `muteSiblings` now shows the tooltip and hover chrome only. Rect marks such as bars, columns, and tiles keep the sibling de-emphasis, and their hover cost does not change.

The keys behind the interaction masks are also memoized on their inputs, so a pointer move with a large selection no longer copies and compares every selected key.

Migration: none for bars and columns. A React chart that set `muteSiblings` on another mark kind no longer mutes the other marks on hover. This includes a chart with a legend entry emphasized: Svelte lifts a hovered mark of any kind out of that mute, and `@ggts-sh/react` now leaves points, paths, segments, and glyphs muted there, where it lifted them before.
