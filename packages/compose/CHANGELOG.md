# @ggts-sh/compose

## 1.0.0

### Major Changes

- 078fade: Release ggts `1.0.0` across `@ggts-sh/spec`, `@ggts-sh/core`, `@ggts-sh/compose`, `@ggts-sh/svelte`, `@ggts-sh/react`, `@ggts-sh/cli`, and `@ggts-sh/skill`.

  - Public root and subpath exports follow Semantic Versioning ([ADR-0027](https://github.com/ggts-sh/ggts/blob/main/docs/decisions/0027-semantic-versioning.md)); JSDoc marks exceptions `@experimental` or `@deprecated`. Cross-package helpers live in `@ggts-sh/{spec,core,compose}/internal` outside SemVer, keeping root entries to public API ([ADR-0028](https://github.com/ggts-sh/ggts/blob/main/docs/decisions/0028-internal-entries.md)).
  - Lock `PortableSpec` JSON Schema `v1` (`https://ggts.sh/schema/v1.json`, with `v0.json` as an alias). Ship `validate()` and `lintSpec()` structured diagnostics, DOM-free headless SVG rendering, hybrid SVG/canvas rendering, and the `ggts check` and `ggts render` CLI loop.
  - Align React and Svelte 5 `Coord*` exports (including `CoordCartesian`, `CoordEqual`, and `CoordTransform`), order dodged bars, columns, boxplots, and violins by trained discrete color or fill scale domain across categories, and stop installing the temporal runtime on barrel import: date scale components call `installTemporal()` on render so unbundled SSR and bundled builds produce identical axes. Charts without a date scale component that parse non-ISO dates or format date ticks must call `installTemporal()`.

  Migration: <https://ggts.sh/guide/changelog>

### Patch Changes

- Updated dependencies [00100fa]
- Updated dependencies [078fade]
  - @ggts-sh/spec@1.0.0

## 0.65.0

### Minor Changes

- 7450df8: Remove the exports that only ggts used from the root entries: TypeBox schemas,
  reference tables, limit constants, palette arrays, single pipeline steps, and
  helpers of the adapters. Components, builders, validators, `runPipeline()`,
  `renderToSVGString()`, `registerAll()`, and the CLI are unchanged.

  `@ggts-sh/react` now exports `COMPOSITION_DIAGNOSTIC_CATALOG` and the types of the
  diagnostics that `ondiagnostic` receives.

  Migration: <https://ggts.sh/guide/upgrading#root-entries-export-only-the-public-api>

### Patch Changes

- e1bf885: Remove the `@lifecycle` comments from the package entry points. The packages
  follow Semantic Versioning, and `@experimental` or `@deprecated` marks an
  exception on the export itself. The skill links to the defaults-editions section
  of the production guide.

  Migration: none — internal comments and skill text; no export changes.

- Updated dependencies [7450df8]
- Updated dependencies [2d34ffd]
- Updated dependencies [e1bf885]
  - @ggts-sh/spec@0.65.0

## 0.64.1

### Patch Changes

- 1198905: Let bundlers drop color palettes and name tables that a chart does not use. A lean React scatter chart shrinks by about 3 KB gzip with esbuild, and by about 50 bytes with Vite.

  Migration: none.

- Updated dependencies [1198905]
  - @ggts-sh/spec@0.64.1

## 0.64.0

### Minor Changes

- 88587b3: Add zero-interaction `GGPlotStatic` components to `@ggts-sh/svelte`, `@ggts-sh/svelte/lean`, `@ggts-sh/react`, and `@ggts-sh/react/lean`.

  `GGPlotStatic` renders `spec`, prop-driven plots, and declarative child layers without loading the interaction runtime, candidate store, tooltip, legend controls, or export helpers. It supports `spec`, `data`, `aes`, `layers`, `width`, `height`, `theme`, `labs`, `edition`, `ariaLabel`, `onrender`, `children`, and `resetScales()`.

  In `@ggts-sh/core`, `@ggts-sh/core/dom` exports `themeTokensToCss`, `themeTokensToCssVars`, `PlotThemeCssTokens`, `A11Y_TABLE_CAP`, `a11yMarkCount`, `a11yRows`, and `collectCanvasRowIndexes`, and `RenderModel.viewport` builds on first read through `installCandidates()`. In `@ggts-sh/compose`, `assemblePortableSpec` forwards `edition`.

  Migration: <https://ggts.sh/guide/upgrading#rendermodel-viewport-requires-installcandidates>

### Patch Changes

- @ggts-sh/spec@0.64.0

## 0.63.0

### Patch Changes

- Updated dependencies [4592b38]
- Updated dependencies [e5dfa29]
- Updated dependencies [d50c93e]
  - @ggts-sh/spec@0.63.0

## 0.62.0

### Patch Changes

- @ggts-sh/spec@0.62.0

## 0.61.0

### Minor Changes

- 0dafdf3: Consolidate shared plot sizing (`resolvePlotSize`, `isContainerWidthProp`), accessible labeling (`plotLabel`), unified datum-key and inspect-identity resolution (`resolveDatumKey`, `pickExplicitDatumKey`, `identityFromSelectInput`, `identityFromInspectInput`, `resolveInspectIdentity`), and `hasPlotLegendIntent` into `@ggts-sh/compose`; add `advanceSemanticKeys`, `createSemanticKeysEpoch`, `collectWiringDiagnostics`, `droppedInspectIdentityDiagnostics`, and `duplicateInspectCapabilityDiagnostics` to `@ggts-sh/core/interaction`; add `observeContainerWidth`, `observeThemeChanges`, `createPaintLedger`, and `isPlotReady` to `@ggts-sh/core/dom`.

  Adapt `@ggts-sh/react` and `@ggts-sh/svelte` onto those helpers:

  - Both hosts respect embedded spec dimensions as fallback size, keep `resetScales()` silent without emitting zoom events, skip row-key resolution on `legendFilter`-only plots, fall back `ariaLabel` to `labs.title`, track canvas readiness through `createPaintLedger`, debounce container resize via `requestAnimationFrame` while retaining the last positive width on zero, deliver once-only deduplicated interaction diagnostics (including wiring, high-cardinality inspect, and dropped inspect identity), and repaint canvas strata on `documentElement` `class`/`data-theme`/`style` plus local container `class`/`style` changes.
  - Fix Svelte's false `INTERACTION_UNSTABLE_KEY` diagnostic when `datumKey` changes on unchanged data by resetting `priorKeys` on `(rows, datumKey)` changes.

  Migration: none — additive.

- 95dd2d2: Consolidate pre-pipeline legend capability merging into `@ggts-sh/compose` (`resolveLegendCapabilities`, `resolveLegendFocusCapability`, `resolveLegendFilterCapability`, `filterEntriesByChannels`, `legendMatchesChannels`, `isLegendFocusPropEnabled`, `isLegendFilterPropEnabled`), narrowing `filter.mode` on `LegendFilterLayerValue` and React `GuideLegend` / `GuideColorsteps` to `"include" | "exclude"` with runtime `TypeError` validation on invalid modes.

  Consolidate post-pipeline legend target geometry, filter transitions, focus transitions, and split key/step lookup into `@ggts-sh/core/interaction`:

  - Add `legend-target-geometry` with swatch-only vertical and horizontal colorsteps hit width (`Math.max(24, stepWidth)`), shared legend builder constants (`LEGEND_PADDING`, `LEGEND_TITLE_HEIGHT`, `LEGEND_ROW_HEIGHT`, `LEGEND_STEP_HEIGHT`), `legendTargetAriaLabel`, `resolveClearControlLayout`, and `shouldRevealClearControl`.
  - Split `legend-filter-entries` and `legend-filter-state` with shared `-0`/`0` `legendValueToken` normalization, `hasScaledConstantEntry`, atomic mode/remap clears, and programmatic reconcile events.
  - Add `legend-focus-machine` with implicit `markPreview` for any focused `steps` legend, `fullLabel ?? label` focus event labels, empty-key suppression, controller-emphasis preview guard, and per-channel discrete-only diagnostics.
  - Split `legend-entry-key-index` and `legend-step-lookup` behind an opaque structured-identity `LegendEntryKeyIndex` (removing `legendIdentityKey`, `keysForLegendEntry`, barrel back-imports inside interaction modules, duplicate `isInteractiveStepsLegend`, hidden `runIds` WeakMap coupling in favor of `PlotDatum.runId`, and runtime `Object.freeze` / `frozenLists`).
  - Migrate `@ggts-sh/svelte` onto the shared compose and core legend modules, delete its four pure legend re-export shims and duplicated pure modules, render `<LegendTargets>` after `<CaptureSurface>` with zero `z-index` declarations (also removing `z-index` from status chrome), and place `<fieldset class="gg-legend-filters">` in normal document flow outside `.gg-plot-root` without fixed bottom-margin workarounds.

  Migration: <https://ggts.sh/guide/upgrading#opaque-legendentrykeyindex-and-shared-legend-modules>

- 05b7ee8: Move legend titles, guide overrides, and forced-identity legend domain computation downstream of scale training into `PlotLook`. Expand `PlotLook` and `SplitPlot.look` to `{ labs, theme, guides }`, remove `LAYOUT_LABELS` from `splitPlotLook`, enforce strict replace semantics in `withLook`, resolve legend titles once (`guide.title ?? labs[aesthetic] ?? humanizedField`) onto both legends and `RenderModel.guidePlans`, and cache the last resolved `(themeSpec, ThemeTokens)` pair on a prepared plot run across resizes.

  Migration: none — additive (`PlotLook` and `SplitPlot.look` gain `guides`; experimental `splitPlotLook` now moves all `labs` into `look`, and `withLook` strictly replaces `labs`, `theme`, and `guides` instead of keeping omitted `guides` from the base spec).

### Patch Changes

- 4c3b8a6: Guard runtime `null` interaction inputs in `normalizeInteractionConfig` and `resolveInteractionScope`, and use `entry.fullLabel ?? entry.label` for Svelte legend-filter checkbox accessible names.
- Updated dependencies [220f6e6]
- Updated dependencies [fe9f955]
- Updated dependencies [1f7a6c3]
  - @ggts-sh/spec@0.61.0

## 0.60.0

### Minor Changes

- 905c24f: The Svelte chart draws its axes, grid, strips, and legends with the SVG text renderer of `@ggts-sh/core`, and shares the interaction configuration and the diagnostics with the other packages. A Svelte chart is about 6 KB smaller after gzip, and an update of its data is about 5% faster. `@ggts-sh/core/svg-live` has a new function, `updateMarkup()`, that changes the elements of an SVG text in place. Positions of this chart furniture now have two decimals, as in `renderToSVGString()`. Each part of the furniture is in a `<g>` element without attributes, and in a circle legend key, the class `gg-legend-key` is now on the group around the circle.

  New exports: `sceneChromeSVG()` from `@ggts-sh/core` and `COMPOSITION_DIAGNOSTIC_CATALOG` from `@ggts-sh/compose`.

  Migration: <https://ggts.sh/guide/upgrading#selectors-for-axes-and-legends-in-svelte>

### Patch Changes

- Updated dependencies [905c24f]
- Updated dependencies [905c24f]
  - @ggts-sh/spec@0.60.0

## 0.59.2

### Patch Changes

- 233a828: A new title, axis title, or theme draws the chart again without new statistics and scales. With 100,000 rows, a box plot needs 0.7 ms for this step in Node (50 ms before). A new legend title and a chart from the `spec` prop still need a complete run.

  The function that `preparePipeline` returns in `@ggts-sh/core` takes these labels and the theme as a second argument.

- 17306bd: Data with `Date` objects is converted to text faster. Dates on whole minutes share the text of their day and their time of day, so 100,000 dates take about 8 ms instead of 50 ms in Node. A parent update with equal columns does not copy the columns before it compares them.
- Updated dependencies [116f32f]
- Updated dependencies [0ac21ed]
- Updated dependencies [52901d4]
- Updated dependencies [c2baec3]
- Updated dependencies [c59141f]
- Updated dependencies [17306bd]
- Updated dependencies [8a18236]
- Updated dependencies [d222212]
  - @ggts-sh/spec@0.59.2

## 0.59.1

### Patch Changes

- 05b4afa: A parent update of a chart with `GeomMap` copies and compares the map rows faster. For a world map with 99,000 rows this work takes about 22 ms instead of 64 ms in Node, and 12 ms instead of 105 ms in Bun.
- 5c876eb: `GGPlot` copies the rows of a chart one time instead of two times. Layers that use the same rows share one copy, and rows that are equal to the drawn rows are compared but not copied. In Node, the copy for five layers that share 100,000 rows takes 8 ms instead of 139 ms.

  The experimental function `samePlot` is gone from `@ggts-sh/compose`. Give the drawn plot to `assemblePortableSpec` as `drawn`, and compare the result with `sameValue`.

- Updated dependencies [aef4336]
- Updated dependencies [ee36e68]
- Updated dependencies [04089c8]
- Updated dependencies [5c876eb]
- Updated dependencies [f54af9f]
- Updated dependencies [47c5c09]
  - @ggts-sh/spec@0.59.1

## 0.59.0

### Patch Changes

- Updated dependencies [808ee60]
- Updated dependencies [5d04b85]
- Updated dependencies [fc15ee6]
  - @ggts-sh/spec@0.59.0

## 0.58.1

### Patch Changes

- 80157de: Keep the chart when its parent passes equal rows again. In React, `data={rows.filter(…)}` makes a new array with equal rows on each render of the parent. In Svelte, `data={view.rows}` signals again each time another part of `view` changes. Both built and drew the chart again: 32,000 points with a tooltip took 34 to 39 ms, and now take 3 to 4 ms. A row that the parent changed in place still draws in both packages, as before. `onrender` no longer runs for equal rows, because nothing is drawn. An equal `layers` prop of a Svelte chart also keeps the chart.

  A Svelte server render copies the rows once instead of 6 or 7 times: 32,000 rows took 52 to 84 ms, and now take 29 to 35 ms.

  Migration: none — internal performance improvement.

- 22bb987: Keep a Svelte chart when its parent makes equal props again. Before, a prop such as `y={view.y}` built and drew the chart again each time another part of `view` changed, for example the row under the pointer. This applies to the mapping, the settings of geoms, scales, labels, guides, and themes. Rows still draw each time that `data` changes, also when it is the same array. React already did this, and both packages now use one comparison.

  Migration: none — internal performance improvement.

- Updated dependencies [7179843]
- Updated dependencies [bb47b47]
  - @ggts-sh/spec@0.58.1

## 0.58.0

### Patch Changes

- 4bdee62: Copy row data faster when a chart is built from an array of rows. Charts with new data render sooner.
- Updated dependencies [4bdee62]
- Updated dependencies [1c20bbb]
  - @ggts-sh/spec@0.58.0

## 0.57.0

### Patch Changes

- Updated dependencies [edf32c3]
- Updated dependencies [25367a1]
  - @ggts-sh/spec@0.57.0

## 0.56.1

### Patch Changes

- Updated dependencies [b2d964b]
- Updated dependencies [11df3c4]
  - @ggts-sh/spec@0.56.1

## 0.56.0

### Minor Changes

- 0658348: Add `theme.yTitlePosition: "rotated" | "top"`. The `"top"` option draws the vertical-axis title horizontally above the panel grid and reclaims the rotated title's left-margin gutter in single-panel and faceted plots. The default and explicit `"rotated"` option preserve existing output.

  Migration: https://ggts.sh/guide/upgrading

- fd04907: Add `theme.titlePosition` and `theme.captionPosition` with `"plot" | "panel"` alignment, plus `theme.captionAlign: "left" | "right"`. Appearance edition 4 aligns web-native captions left by default; edition-3 specs and print-parity themes keep right alignment. Titles, subtitles, and captions now wrap losslessly into measured SVG lines at narrow widths, with matching layout space in headless, React, and Svelte rendering.

  Migration: https://ggts.sh/guide/upgrading

- a5ab37d: Add `position="repel"` to text and label geoms with deterministic measured one-axis relaxation, optional leader segments, and reserved right-edge label gutters. Text and label geoms now support `stat="manual"`, including `fun="last"` for endpoint labels.

  Migration: none — additive. Existing specs and layouts are unchanged unless they opt into `position="repel"`.

### Patch Changes

- Updated dependencies [96f56b2]
- Updated dependencies [0658348]
- Updated dependencies [fd04907]
- Updated dependencies [a5ab37d]
- Updated dependencies [8ef45de]
- Updated dependencies [4ce8ffd]
  - @ggts-sh/spec@0.56.0

## 0.55.0

### Patch Changes

- @ggts-sh/spec@0.55.0

## 0.54.0

### Patch Changes

- Updated dependencies [acd24d2]
- Updated dependencies [5fa8d01]
  - @ggts-sh/spec@0.54.0

## 0.53.0

### Patch Changes

- @ggts-sh/spec@0.53.0

## 0.52.0

### Patch Changes

- @ggts-sh/spec@0.52.0

## 0.51.2

### Patch Changes

- @ggts-sh/spec@0.51.2

## 0.51.1

### Patch Changes

- @ggts-sh/spec@0.51.1

## 0.51.0

### Patch Changes

- Updated dependencies [a318ec0]
- Updated dependencies [1c1363d]
  - @ggts-sh/spec@0.51.0

## 0.50.0

### Patch Changes

- Updated dependencies [138f3b5]
  - @ggts-sh/spec@0.50.0

## 0.49.1

### Patch Changes

- Updated dependencies [f6bd3b0]
- Updated dependencies [554ce46]
- Updated dependencies [d3ea488]
- Updated dependencies [2dd797c]
- Updated dependencies [6f06e9c]
- Updated dependencies [aace929]
  - @ggts-sh/spec@0.49.1

## 0.49.0

### Patch Changes

- Updated dependencies [2987f0a]
- Updated dependencies [986e5c8]
- Updated dependencies [7fb7d74]
- Updated dependencies [cec2c22]
- Updated dependencies [6d0a6b8]
- Updated dependencies [4cdc6ee]
- Updated dependencies [ad04679]
- Updated dependencies [2b1d75d]
- Updated dependencies [cdbb11e]
  - @ggts-sh/spec@0.49.0

## 0.48.3

### Patch Changes

- @ggts-sh/spec@0.48.3

## 0.48.2

### Patch Changes

- @ggts-sh/spec@0.48.2

## 0.48.1

### Patch Changes

- @ggts-sh/spec@0.48.1

## 0.48.0

### Patch Changes

- Updated dependencies [4da628c]
  - @ggts-sh/spec@0.48.0

## 0.47.0

### Patch Changes

- Updated dependencies [00e1f32]
  - @ggts-sh/spec@0.47.0

## 0.46.0

### Patch Changes

- Updated dependencies [d13aa0b]
  - @ggts-sh/spec@0.46.0

## 0.45.0

### Patch Changes

- Updated dependencies [ede3ce2]
- Updated dependencies [5d793ac]
- Updated dependencies [e5a62ce]
  - @ggts-sh/spec@0.45.0

## 0.44.0

### Patch Changes

- Updated dependencies [0042a00]
- Updated dependencies [f413d5f]
- Updated dependencies [50ffc5e]
  - @ggts-sh/spec@0.44.0

## 0.43.2

### Patch Changes

- @ggts-sh/spec@0.43.2

## 0.43.1

### Patch Changes

- @ggts-sh/spec@0.43.1

## 0.43.0

### Minor Changes

- b68b75c: Share interaction behavior between React and Svelte, render React charts during SSR, and qualify both adapters as installed packages. Add typed React grammar children and complete framework examples.

  Add `ggts check` and `ggts render`, move teaching datasets to `@ggts-sh/core/data` with the Svelte compatibility export, and document the shared agent sandbox workflow in one skill package.

  Rename all seven packages from `@ggsvelte/*` to `@ggts-sh/*`, rename the Svelte migration executable to `ggts-codemod`, and serve documentation at `https://ggts.sh`. Existing old-scope installations remain available.

  Migration: https://ggts.sh/guide/upgrading#0-42-to-0-43

### Patch Changes

- Updated dependencies [b68b75c]
  - @ggts-sh/spec@0.43.0

## 0.42.0

### Minor Changes

- c390b04: Add `@ggsvelte/react`, a React DOM adapter over the same core pipeline and ggplot2 names as `@ggsvelte/svelte`. Shared spec assembly lives in `@ggsvelte/compose`.

  Migration: none — additive

### Patch Changes

- @ggsvelte/spec@0.42.0
