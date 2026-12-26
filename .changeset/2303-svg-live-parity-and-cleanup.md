---
"@ggts-sh/core": minor
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Fix static-versus-live SVG patching drift, add Trusted Types safety, SSR hydration adoption, and minimal-move focus-order raising in `@ggts-sh/core/svg-live`, migrate `@ggts-sh/react` onto those guarantees, and delete dead `RectsBatch` paint/glow fields and dormant Svelte per-mark `focusable` plumbing.

- Reuse `letterboxGutterRects` in live plot patching, forward `paintMode`, `idScope`, and `clipPath` in boxed/repel glyph patching while toggling group `alpha` without discarding `<text>` DOM nodes, and skip redundant `pathData` formatting when tessellated segment positions are unchanged.
- Replace raw `innerHTML` in live SVG patching and React SVG strata with Trusted-Types-safe `createElements`, add `LiveSvgOptions.adopt` for SSR hydration adoption, and add `applyBatchFocusMask` / `LiveSvgHandle.applyMasks` (plus optional `masks` on `update`) for `opacity` attributes, `data-gg-focused`, and minimal-move DOM focus-order raising.
- Remove unused `fillPaint`, `strokePaint`, and `glow` fields from `RectsBatch`, `collectPaintResources`, and polar rect conversion; remove dormant per-mark `focusable` props (and scene `markLabel` forwarding) plus the stale capture-surface comment from Svelte.
- Update React to adopt `opacity` attributes, `data-gg-focused`, minimal-move focus-order raising, SSR `<svg>` adoption, and client-side Trusted Types safety (omitting `dangerouslySetInnerHTML` on client mounts); update `labelStrata` to leave `aria-hidden="true"` strata untouched and update `<title>` on live SVG renames.

Migration: <https://ggts.sh/guide/upgrading#live-svg-patching-api-and-rectsbatch-field-removal>
