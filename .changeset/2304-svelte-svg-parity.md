---
"@ggts-sh/core": minor
"@ggts-sh/svelte": patch
---

Extract shared pure SVG mark-attribute rules (`batchGlowFilter`, `batchKindClass`, `dashString`, `formatFocusOpacity`, plus re-exports of `collectPaintResources`, `escapeXML`, `labelBoxOrigin`, `paintDefsSvg`, `paintFill`, `paintStroke`, `paintsGlyphBoxes`, and `px`) into `@ggts-sh/core` and shared minimal-move DOM focus reordering (`reorderFocusItems`, `FocusReorderItem`) into `@ggts-sh/core/dom`.

Wire `@ggts-sh/svelte` scene rendering onto those shared helpers (applying the pre-agreed bundle-cap fallback for #2304 because direct `patchBatchGroup` unification exceeded the `1_135_000` raw-byte scatter ceiling):

- Emit namespaced within-mark gradient and glow `<defs>` via `paintDefsSvg` (synced without `innerHTML` under Trusted Types) and apply `url(#...)` paint and glow filter references in `SceneView` and `Batch`.
- Format Svelte SVG numeric attributes with core `px()` (two decimals), round `alpha * interactionMuted` through `formatFocusOpacity` (keeping raw `0.997` emitted as `"1"`), omit redundant `<text font-size>` when `batch.sizes` is absent, restrict `fill-rule` to filled paths, and match core `escapeXML` escaping (including `>`).
- Reuse `reorderFocusItems` in both `@ggts-sh/core/svg-live` and `@ggts-sh/svelte`.

Migration: none — additive.
