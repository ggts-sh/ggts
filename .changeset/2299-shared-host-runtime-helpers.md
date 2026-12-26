---
"@ggts-sh/compose": minor
"@ggts-sh/core": minor
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Consolidate shared plot sizing (`resolvePlotSize`, `isContainerWidthProp`), accessible labeling (`plotLabel`), unified datum-key and inspect-identity resolution (`resolveDatumKey`, `pickExplicitDatumKey`, `identityFromSelectInput`, `identityFromInspectInput`, `resolveInspectIdentity`), and `hasPlotLegendIntent` into `@ggts-sh/compose`; add `advanceSemanticKeys`, `createSemanticKeysEpoch`, `collectWiringDiagnostics`, `droppedInspectIdentityDiagnostics`, and `duplicateInspectCapabilityDiagnostics` to `@ggts-sh/core/interaction`; add `observeContainerWidth`, `observeThemeChanges`, `createPaintLedger`, and `isPlotReady` to `@ggts-sh/core/dom`.

Adapt `@ggts-sh/react` and `@ggts-sh/svelte` onto those helpers:

- Both hosts respect embedded spec dimensions as fallback size, keep `resetScales()` silent without emitting zoom events, skip row-key resolution on `legendFilter`-only plots, fall back `ariaLabel` to `labs.title`, track canvas readiness through `createPaintLedger`, debounce container resize via `requestAnimationFrame` while retaining the last positive width on zero, deliver once-only deduplicated interaction diagnostics (including wiring, high-cardinality inspect, and dropped inspect identity), and repaint canvas strata on `documentElement` `class`/`data-theme`/`style` plus local container `class`/`style` changes.
- Fix Svelte's false `INTERACTION_UNSTABLE_KEY` diagnostic when `datumKey` changes on unchanged data by resetting `priorKeys` on `(rows, datumKey)` changes.

Migration: none — additive.
