---
"@ggts-sh/compose": minor
"@ggts-sh/core": minor
"@ggts-sh/react": minor
"@ggts-sh/svelte": minor
---

Consolidate pre-pipeline legend capability merging into `@ggts-sh/compose` (`resolveLegendCapabilities`, `resolveLegendFocusCapability`, `resolveLegendFilterCapability`, `filterEntriesByChannels`, `legendMatchesChannels`, `isLegendFocusPropEnabled`, `isLegendFilterPropEnabled`), narrowing `filter.mode` on `LegendFilterLayerValue` and React `GuideLegend` / `GuideColorsteps` to `"include" | "exclude"` with runtime `TypeError` validation on invalid modes.

Consolidate post-pipeline legend target geometry, filter transitions, focus transitions, and split key/step lookup into `@ggts-sh/core/interaction`:

- Add `legend-target-geometry` with swatch-only vertical and horizontal colorsteps hit width (`Math.max(24, stepWidth)`), shared legend builder constants (`LEGEND_PADDING`, `LEGEND_TITLE_HEIGHT`, `LEGEND_ROW_HEIGHT`, `LEGEND_STEP_HEIGHT`), `legendTargetAriaLabel`, `resolveClearControlLayout`, and `shouldRevealClearControl`.
- Split `legend-filter-entries` and `legend-filter-state` with shared `-0`/`0` `legendValueToken` normalization, `hasScaledConstantEntry`, atomic mode/remap clears, and programmatic reconcile events.
- Add `legend-focus-machine` with implicit `markPreview` for any focused `steps` legend, `fullLabel ?? label` focus event labels, empty-key suppression, controller-emphasis preview guard, and per-channel discrete-only diagnostics.
- Split `legend-entry-key-index` and `legend-step-lookup` behind an opaque structured-identity `LegendEntryKeyIndex` (removing `legendIdentityKey`, `keysForLegendEntry`, barrel back-imports inside interaction modules, duplicate `isInteractiveStepsLegend`, hidden `runIds` WeakMap coupling in favor of `PlotDatum.runId`, and runtime `Object.freeze` / `frozenLists`).
- Migrate `@ggts-sh/svelte` onto the shared compose and core legend modules, delete its four pure legend re-export shims and duplicated pure modules, render `<LegendTargets>` and `<LegendFilters>` after `<CaptureSurface>` with zero `z-index` declarations (also removing `z-index` from status chrome), and place `<fieldset class="gg-legend-filters">` in normal document flow outside `.gg-plot-root` without fixed bottom-margin workarounds.

Migration: <https://ggts.sh/guide/upgrading#opaque-legendentrykeyindex-and-shared-legend-modules>
