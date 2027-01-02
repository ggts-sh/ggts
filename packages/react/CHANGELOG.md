# @ggts-sh/react

## 1.0.0

### Major Changes

- 078fade: Release ggts `1.0.0` across `@ggts-sh/spec`, `@ggts-sh/core`, `@ggts-sh/compose`, `@ggts-sh/svelte`, `@ggts-sh/react`, `@ggts-sh/cli`, and `@ggts-sh/skill`.

  - Public root and subpath exports follow Semantic Versioning ([ADR-0027](https://github.com/ggts-sh/ggts/blob/main/docs/decisions/0027-semantic-versioning.md)); JSDoc marks exceptions `@experimental` or `@deprecated`. Cross-package helpers live in `@ggts-sh/{spec,core,compose}/internal` outside SemVer, keeping root entries to public API ([ADR-0028](https://github.com/ggts-sh/ggts/blob/main/docs/decisions/0028-internal-entries.md)).
  - Lock `PortableSpec` JSON Schema `v1` (`https://ggts.sh/schema/v1.json`, with `v0.json` as an alias). Ship `validate()` and `lintSpec()` structured diagnostics, DOM-free headless SVG rendering, hybrid SVG/canvas rendering, and the `ggts check` and `ggts render` CLI loop.
  - Align React and Svelte 5 `Coord*` exports (including `CoordCartesian`, `CoordEqual`, and `CoordTransform`), order dodged bars, columns, boxplots, and violins by trained discrete color or fill scale domain across categories, and stop installing the temporal runtime on barrel import: date scale components call `installTemporal()` on render so unbundled SSR and bundled builds produce identical axes. Charts without a date scale component that parse non-ISO dates or format date ticks must call `installTemporal()`.

  Migration: <https://ggts.sh/guide/changelog>

### Minor Changes

- bb6311c: Export `CoordCartesian`, `CoordEqual`, and `CoordTransform` from `@ggts-sh/react` and `@ggts-sh/react/lean`, matching `@ggts-sh/svelte`. Type the `value` prop of React `Coord` as `CoordSpec | "flip"`. Re-export `CoordSpec` and `CoordTransformOptions` from `@ggts-sh/react` and `@ggts-sh/react/lean`. Drop the Svelte-only label from the unregistered coordinate transform error and note React `<CoordTransform>` self-registration in the skill reference.

  Migration: none — additive.

- 7036579: Stop installing the temporal runtime on module load of `@ggts-sh/react` and `@ggts-sh/svelte` temporal scale shells. Each date scale component calls `installTemporal()` when it renders, so unbundled SSR and bundled builds produce identical axes for date-like and ISO columns. Add the `temporal-runtime-missing` advisory in `@ggts-sh/core` naming `installTemporal()` when an auto-detected ISO date or date-like string column renders without the temporal runtime. Update the skill temporal-scales note to match render-time installation.

  Migration: <https://ggts.sh/guide/temporal-scales#load-the-date-code>

### Patch Changes

- ec250bd: A chart uses the Escape key only when it closes a tooltip or cancels an area selection. A dialog around the chart receives the key in all other cases.

  Migration: none — bug fix.

- Updated dependencies [00100fa]
- Updated dependencies [a962a3c]
- Updated dependencies [c01e487]
- Updated dependencies [bb6311c]
- Updated dependencies [7036579]
- Updated dependencies [078fade]
  - @ggts-sh/spec@1.0.0
  - @ggts-sh/core@1.0.0
  - @ggts-sh/compose@1.0.0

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
  - @ggts-sh/core@0.65.0
  - @ggts-sh/compose@0.65.0

## 0.64.1

### Patch Changes

- 298de67: Charts that do not install the temporal runtime no longer include the code that only the runtime can reach: planned date axis ticks, and the reports for values that an explicit date parser rejects. A scatter chart is about 1.1 KB smaller (gzip) in the default, lean, and headless entries. Behavior does not change.
- a41a34f: Load band-axis tick layout, forced identity legends, and facet row partitioning only in builds that register them. A lean scatter chart shrinks by about 2 KB gzip. Charts, errors, and the registration API do not change.

  Migration: none.

- 88fd382: Make production bundles smaller with short error text and short private names. Bundlers that set the `production` export condition, such as Vite and webpack, now load a second build of `@ggts-sh/core`. That build has short text for render-time errors, warnings, and diagnostics. The text is a link to the errors reference and the values, for example `https://ggts.sh/guide/errors#invalid-aesthetic-constant size`. The build also has short names for private properties, which a debugger shows. A lean scatter chart shrinks by about 4 KB gzip, and a chart with the default registration by about 6 KB.

  Public names, types, chart output, `code`, `path`, and advisories do not change. Registration errors, spec validation errors, and the CLI keep their full text, and so do development servers and Node. Do not match on `message`; match on `code`.

  Migration: none.

- Updated dependencies [298de67]
- Updated dependencies [a41a34f]
- Updated dependencies [88fd382]
- Updated dependencies [1198905]
  - @ggts-sh/core@0.64.1
  - @ggts-sh/spec@0.64.1
  - @ggts-sh/compose@0.64.1

## 0.64.0

### Minor Changes

- 74f6f52: Add the `@ggts-sh/core/export` subpath export (`exportPlotSvg`, `exportPlotPng`, and export types) and load it on demand from `<GGPlot>` `exportSvg()` and `exportPng()` in `@ggts-sh/svelte` and `@ggts-sh/react` so initial chart bundles omit `dom/client-export`, `render-svg`, `pipeline/run-scene`, `editions-slim`, `theme-slim`, and (in Svelte) `render-svg-marks` and `render-svg-scene`.

  Split shared scene-chrome helpers into `render-svg-chrome.ts` and shared mark helpers (including `pointShape`) into `render-svg-mark-helpers.ts`, keeping re-exports from `render-svg-scene.ts` and `render-svg-marks.ts` intact.

  `<GGPlot>` `exportSvg()` returns `Promise<string>` instead of `string`. Update callers to `await plot.exportSvg(...)`. Both `exportSvg()` and `exportPng()` capture plot input before the dynamic import, so calling either without a rendered plot root rejects with `"Plot export requires a rendered plot."`. `@ggts-sh/core/dom` keeps re-exporting `exportPlotSvg` and `exportPlotPng`.

  Update `@ggts-sh/skill` references and package READMEs to document the async export methods and `@ggts-sh/core/export`.

  Migration: <https://ggts.sh/guide/upgrading#async-exportsvg-and-exportpng>

- a91d592: Load canvas mark drawers (and `CanvasA11y` in Svelte) on demand when a canvas stratum mounts, keeping them out of SVG-only initial bundles. Add the `@ggts-sh/core/canvas` subpath, the `registerCanvasPainter` / `getCanvasPainter` registry on `@ggts-sh/core/dom`, and the synchronous `registerCanvas()` helper on `@ggts-sh/core/canvas`, `@ggts-sh/svelte/lean`, `@ggts-sh/svelte`, `@ggts-sh/react/lean`, and `@ggts-sh/react`.

  Migration: none — additive.

- 13c418b: Non-date React scale components in `@ggts-sh/react` and `@ggts-sh/react/lean`, such as `<ScaleColorBrewer>` and `<ScaleXLog10>`, stop calling `installTemporalWithoutPolyfill()` on import, matching `@ggts-sh/svelte`. Importing `ScaleXLog10` from `@ggts-sh/react/lean` drops from 45,659 B raw / 13,689 B gzip-9 to 2,204 B raw / 925 B gzip-9 (-43,455 B raw / -12,764 B gzip-9). Importing `ScaleColorBrewer` from `@ggts-sh/react` drops from 312,670 B raw / 88,123 B gzip-9 to 275,465 B raw / 77,422 B gzip-9 (-37,205 B raw / -10,701 B gzip-9). Temporal scale components such as `<ScaleXDate>` continue to import `@ggts-sh/core/temporal`.

  Migration: <https://ggts.sh/guide/upgrading#non-date-react-scale-components-stop-installing-temporal-formatting>

- a8fb00f: Move facet partitioning/layout (including strip contrast), post-stat coordinate transform projection/tessellation, and polar/radial coordinate projection behind opt-in `registerFacets()`, `registerCoordTransform()`, and `registerPolar()` hooks.

  Migration: <https://ggts.sh/guide/upgrading#opt-in-facet-coord-transform-and-polar-registration>

- 88587b3: Add zero-interaction `GGPlotStatic` components to `@ggts-sh/svelte`, `@ggts-sh/svelte/lean`, `@ggts-sh/react`, and `@ggts-sh/react/lean`.

  `GGPlotStatic` renders `spec`, prop-driven plots, and declarative child layers without loading the interaction runtime, candidate store, tooltip, legend controls, or export helpers. It supports `spec`, `data`, `aes`, `layers`, `width`, `height`, `theme`, `labs`, `edition`, `ariaLabel`, `onrender`, `children`, and `resetScales()`.

  In `@ggts-sh/core`, `@ggts-sh/core/dom` exports `themeTokensToCss`, `themeTokensToCssVars`, `PlotThemeCssTokens`, `A11Y_TABLE_CAP`, `a11yMarkCount`, `a11yRows`, and `collectCanvasRowIndexes`, and `RenderModel.viewport` builds on first read through `installCandidates()`. In `@ggts-sh/compose`, `assemblePortableSpec` forwards `edition`.

  Migration: <https://ggts.sh/guide/upgrading#rendermodel-viewport-requires-installcandidates>

### Patch Changes

- Updated dependencies [74f6f52]
- Updated dependencies [a91d592]
- Updated dependencies [a8fb00f]
- Updated dependencies [88587b3]
  - @ggts-sh/core@0.64.0
  - @ggts-sh/compose@0.64.0
  - @ggts-sh/spec@0.64.0

## 0.63.0

### Patch Changes

- 3a7ba35: Inline per-geom `PARAM_KEYS` in generated Svelte and React `<Geom*>` shells so consumer bundles exclude the 49-geom `GEOM_PARAM_KEYS` table, strip runtime CSS comments from Svelte `<style>` blocks, and compact `REACT_PLOT_CHROME_CSS` in `@ggts-sh/react`.

  Migration: none — internal implementation.

- Updated dependencies [f476b10]
- Updated dependencies [4592b38]
- Updated dependencies [e5dfa29]
- Updated dependencies [d50c93e]
  - @ggts-sh/core@0.63.0
  - @ggts-sh/spec@0.63.0
  - @ggts-sh/compose@0.63.0

## 0.62.0

### Patch Changes

- Updated dependencies [4c64c57]
  - @ggts-sh/core@0.62.0
  - @ggts-sh/compose@0.62.0
  - @ggts-sh/spec@0.62.0

## 0.61.0

### Minor Changes

- 95dd2d2: Consolidate pre-pipeline legend capability merging into `@ggts-sh/compose` (`resolveLegendCapabilities`, `resolveLegendFocusCapability`, `resolveLegendFilterCapability`, `filterEntriesByChannels`, `legendMatchesChannels`, `isLegendFocusPropEnabled`, `isLegendFilterPropEnabled`), narrowing `filter.mode` on `LegendFilterLayerValue` and React `GuideLegend` / `GuideColorsteps` to `"include" | "exclude"` with runtime `TypeError` validation on invalid modes.

  Consolidate post-pipeline legend target geometry, filter transitions, focus transitions, and split key/step lookup into `@ggts-sh/core/interaction`:

  - Add `legend-target-geometry` with swatch-only vertical and horizontal colorsteps hit width (`Math.max(24, stepWidth)`), shared legend builder constants (`LEGEND_PADDING`, `LEGEND_TITLE_HEIGHT`, `LEGEND_ROW_HEIGHT`, `LEGEND_STEP_HEIGHT`), `legendTargetAriaLabel`, `resolveClearControlLayout`, and `shouldRevealClearControl`.
  - Split `legend-filter-entries` and `legend-filter-state` with shared `-0`/`0` `legendValueToken` normalization, `hasScaledConstantEntry`, atomic mode/remap clears, and programmatic reconcile events.
  - Add `legend-focus-machine` with implicit `markPreview` for any focused `steps` legend, `fullLabel ?? label` focus event labels, empty-key suppression, controller-emphasis preview guard, and per-channel discrete-only diagnostics.
  - Split `legend-entry-key-index` and `legend-step-lookup` behind an opaque structured-identity `LegendEntryKeyIndex` (removing `legendIdentityKey`, `keysForLegendEntry`, barrel back-imports inside interaction modules, duplicate `isInteractiveStepsLegend`, hidden `runIds` WeakMap coupling in favor of `PlotDatum.runId`, and runtime `Object.freeze` / `frozenLists`).
  - Migrate `@ggts-sh/svelte` onto the shared compose and core legend modules, delete its four pure legend re-export shims and duplicated pure modules, render `<LegendTargets>` after `<CaptureSurface>` with zero `z-index` declarations (also removing `z-index` from status chrome), and place `<fieldset class="gg-legend-filters">` in normal document flow outside `.gg-plot-root` without fixed bottom-margin workarounds.

  Migration: <https://ggts.sh/guide/upgrading#opaque-legendentrykeyindex-and-shared-legend-modules>

- 5bd4296: Require `lineagesOf` on `CandidateStore` and `RELEASED_CANDIDATE_STORE` (and `queryLineages` on `SemanticViewportPanel`), unify pre-build and post-build `CandidateStore.dispose()` state (`epoch: -1`, `size: 0`, empty `lineagesOf`), replace the `maxDistance: -Infinity` sentinel with `unboundedAutoX?: boolean` across normalization, core nearest lookup, Svelte, and React (including the re-exported `normalizeInteractionConfig` and `ResolvedInteractionConfig`), and remove `StaticQuadtree` from `@ggts-sh/core/dom` exports.

  Migration: <https://ggts.sh/guide/upgrading#candidatestore-contract-and-staticquadtree-move>

### Patch Changes

- 0dafdf3: Consolidate shared plot sizing (`resolvePlotSize`, `isContainerWidthProp`), accessible labeling (`plotLabel`), unified datum-key and inspect-identity resolution (`resolveDatumKey`, `pickExplicitDatumKey`, `identityFromSelectInput`, `identityFromInspectInput`, `resolveInspectIdentity`), and `hasPlotLegendIntent` into `@ggts-sh/compose`; add `advanceSemanticKeys`, `createSemanticKeysEpoch`, `collectWiringDiagnostics`, `droppedInspectIdentityDiagnostics`, and `duplicateInspectCapabilityDiagnostics` to `@ggts-sh/core/interaction`; add `observeContainerWidth`, `observeThemeChanges`, `createPaintLedger`, and `isPlotReady` to `@ggts-sh/core/dom`.

  Adapt `@ggts-sh/react` and `@ggts-sh/svelte` onto those helpers:

  - Both hosts respect embedded spec dimensions as fallback size, keep `resetScales()` silent without emitting zoom events, skip row-key resolution on `legendFilter`-only plots, fall back `ariaLabel` to `labs.title`, track canvas readiness through `createPaintLedger`, debounce container resize via `requestAnimationFrame` while retaining the last positive width on zero, deliver once-only deduplicated interaction diagnostics (including wiring, high-cardinality inspect, and dropped inspect identity), and repaint canvas strata on `documentElement` `class`/`data-theme`/`style` plus local container `class`/`style` changes.
  - Fix Svelte's false `INTERACTION_UNSTABLE_KEY` diagnostic when `datumKey` changes on unchanged data by resetting `priorKeys` on `(rows, datumKey)` changes.

  Migration: none — additive.

- 0615ac9: Add pure semantic presentation projection (`projectSemanticPresentation`, `resolvePresentationFocusKeys`, `resolveRectFocusPrimitives`, `projectSelectedAnchors`, `projectEmphasizedAnchors`, `projectInteractionMasks`, `needsIntervalConsumptionWalk`, `EMPTY_INTERACTION_MASKS`, `SemanticPresentation`, and `SemanticPresentationInput`) to `@ggts-sh/core/interaction`, plus optional `MergePresentationFocusOptions.emphasisKeySet` for prebuilt membership checks.

  Unify `@ggts-sh/react` and `@ggts-sh/svelte` onto that projection seam:

  - Both hosts draw selection rings for both `selectedKeys` and `intervalKeys` without muting unselected marks on selection (resolving #2208).
  - Hovering any mark kind lifts it out of active legend mute via `mergePresentationFocusKeys` in both hosts.
  - React passes keyless rect primitives into interaction mask building (`buildPrimitiveInteractionMasks` when focus keys are empty, `buildInteractionMasksWithLookup` when emphasis is active) so keyless rect `muteSiblings` matches Svelte.
  - Treat emphasis arrays as immutable by contract and remove the four `Object.isFrozen` mutation-guard branches from Svelte's internal semantic projection wrapper (callers must replace array references rather than mutating in place).

  Migration: none — additive `@ggts-sh/core/interaction` exports; host alignment changes selection muting, hover un-muting, and keyless rect `muteSiblings` to match the canonical contract recorded in ADR 0025.

- db3232f: Migrate `@ggts-sh/react` onto the shared `@ggts-sh/compose` and `@ggts-sh/core/interaction` legend modules (`resolveLegendCapabilities`, `legend-target-geometry`, `legend-filter-state`, `legend-focus-machine`, `LegendEntryKeyIndex`), fix merged-legend, scaled-constant, atomic-reset, reconciliation-event, and memoization bugs, and bring React legend chrome and `<fieldset>` filter controls to accessibility and interaction parity with Svelte.

  Migration: none — internal refactor and bug fixes with no public API additions.

- 59edc89: Fix static-versus-live SVG patching drift, add Trusted Types safety, SSR hydration adoption, and minimal-move focus-order raising in `@ggts-sh/core/svg-live`, migrate `@ggts-sh/react` onto those guarantees, and delete dead `RectsBatch` paint/glow fields and dormant Svelte per-mark `focusable` plumbing.

  - Reuse `letterboxGutterRects` in live plot patching, forward `paintMode`, `idScope`, and `clipPath` in boxed/repel glyph patching while toggling group `alpha` without discarding `<text>` DOM nodes, and skip redundant `pathData` formatting when tessellated segment positions are unchanged.
  - Replace raw `innerHTML` in live SVG patching and React SVG strata with Trusted-Types-safe `createElements`, add `LiveSvgOptions.adopt` for SSR hydration adoption, and add `applyBatchFocusMask` / `LiveSvgHandle.applyMasks` (plus optional `masks` on `update`) for `opacity` attributes, `data-gg-focused`, and minimal-move DOM focus-order raising.
  - Remove unused `fillPaint`, `strokePaint`, and `glow` fields from `RectsBatch`, `collectPaintResources`, and polar rect conversion; remove dormant per-mark `focusable` props (and scene `markLabel` forwarding) plus the stale capture-surface comment from Svelte.
  - Update React to adopt `opacity` attributes, `data-gg-focused`, minimal-move focus-order raising, SSR `<svg>` adoption, and client-side Trusted Types safety (omitting `dangerouslySetInnerHTML` on client mounts); update `labelStrata` to leave `aria-hidden="true"` strata untouched and update `<title>` on live SVG renames.

  Migration: <https://ggts.sh/guide/upgrading#live-svg-patching-api-and-rectsbatch-field-removal>

- Updated dependencies [0dafdf3]
- Updated dependencies [0615ac9]
- Updated dependencies [95dd2d2]
- Updated dependencies [59edc89]
- Updated dependencies [f32f0d2]
- Updated dependencies [5bd4296]
- Updated dependencies [1685fba]
- Updated dependencies [e25d6d6]
- Updated dependencies [220f6e6]
- Updated dependencies [4c3b8a6]
- Updated dependencies [05b7ee8]
- Updated dependencies [8995c3f]
- Updated dependencies [7e3fd41]
- Updated dependencies [fe9f955]
- Updated dependencies [1f7a6c3]
- Updated dependencies [6b17c63]
  - @ggts-sh/compose@0.61.0
  - @ggts-sh/core@0.61.0
  - @ggts-sh/spec@0.61.0

## 0.60.0

### Minor Changes

- 905c24f: A React scale component without dates, such as `<ScaleColorBrewer>`, no longer adds the Temporal polyfill. A chart with such a scale is about 46 KB smaller after gzip, and its date labels stay the same. `@ggts-sh/core` exports the new function `installTemporalWithoutPolyfill()`. A chart that sets a time zone other than UTC, for example with `<ScaleColorContinuous timezone="Europe/Berlin">`, can need one call to `installTemporal()`. An error about a time zone on a color, size, or alpha scale now names the time zone and the cause.

  Migration: <https://ggts.sh/guide/upgrading#time-zones-without-a-date-scale-component-in-react>

### Patch Changes

- 905c24f: The SVG text of `renderToSVGString()` and of the React chart escapes each value of a spec. Before, a spec from an untrusted source could add markup to the page through values such as `theme.ink`, a constant color, a shape in `scales.shape.range`, or a color of a gradient. Migration: none.
- Updated dependencies [905c24f]
- Updated dependencies [905c24f]
- Updated dependencies [905c24f]
- Updated dependencies [905c24f]
- Updated dependencies [905c24f]
- Updated dependencies [905c24f]
  - @ggts-sh/spec@0.60.0
  - @ggts-sh/core@0.60.0
  - @ggts-sh/compose@0.60.0

## 0.59.2

### Patch Changes

- 233a828: A new title, axis title, or theme draws the chart again without new statistics and scales. With 100,000 rows, a box plot needs 0.7 ms for this step in Node (50 ms before). A new legend title and a chart from the `spec` prop still need a complete run.

  The function that `preparePipeline` returns in `@ggts-sh/core` takes these labels and the theme as a second argument.

- 379dcd2: A canvas chart of points, bars, or tiles draws only the region around the marks whose focus changed, not all its marks. With an active legend entry in Svelte, a hover over 10,000 points paints in 3 ms instead of 14 ms in Chromium, and in 6 ms instead of 27 ms in WebKit. The same applies to `muteSiblings` on canvas bars and tiles in both packages.
- d392132: An interactive chart without an `id` column uses the index of each row as its key. It no longer copies each complete row to find that index: for 10,000 rows with 30 fields, this step takes 2 ms instead of 30 ms in Node on the first render and for new data. In React, a parent render with inline `inspect` or `select` options also keeps these keys.
- Updated dependencies [2dbbb17]
- Updated dependencies [a2b7ae5]
- Updated dependencies [822d154]
- Updated dependencies [7acf087]
- Updated dependencies [ac6e244]
- Updated dependencies [a13586a]
- Updated dependencies [c5065d0]
- Updated dependencies [2f647e6]
- Updated dependencies [2508ef1]
- Updated dependencies [116f32f]
- Updated dependencies [0ac21ed]
- Updated dependencies [52901d4]
- Updated dependencies [9d87c64]
- Updated dependencies [55cff43]
- Updated dependencies [c2baec3]
- Updated dependencies [99013e0]
- Updated dependencies [c59141f]
- Updated dependencies [233a828]
- Updated dependencies [20d7c4e]
- Updated dependencies [dc4d786]
- Updated dependencies [72b172d]
- Updated dependencies [2f887a5]
- Updated dependencies [400dc93]
- Updated dependencies [c2af424]
- Updated dependencies [379dcd2]
- Updated dependencies [17306bd]
- Updated dependencies [828b010]
- Updated dependencies [d392132]
- Updated dependencies [edfafc6]
- Updated dependencies [4b2f444]
- Updated dependencies [c4f42a2]
- Updated dependencies [d0e18e0]
- Updated dependencies [8a18236]
- Updated dependencies [d222212]
  - @ggts-sh/core@0.59.2
  - @ggts-sh/spec@0.59.2
  - @ggts-sh/compose@0.59.2

## 0.59.1

### Patch Changes

- 43eb669: With an `onselect` or `oninteraction` listener, a move of an interval brush takes about half the time. The selection reads only the source rows of the marks, and no other facts of them.

  Migration: none — internal performance work.

- 2a1192e: Charts draw and update with less work, and the picture does not change. For an SVG line chart with 30,000 points, the script time falls from about 14 ms to 9 ms for the first drawing and from about 9 ms to 5 ms for an update. The core entries are 3 to 7% smaller after compression.

  A live SVG chart now keeps its axis, grid, and title elements when an update changes only their positions or text.

  Migration: none — internal performance work.

- 2a3b774: The first hover on a mark no longer lists the rows of every legend entry, unless the chart has a stepped legend. With 100,000 points and legend focus, the search for the mark takes about 95 ms instead of 170 ms.

  The experimental function `createLegendMarkPreview` now takes this list as a function, and calls it only if it needs the list.

- 5064b49: The first hover over a legend is faster. A layer now resolves the key of each source row one time for all of its legends, and reads a field one time for a legend that shows it with two aesthetics. The lists in the map that `buildLegendEntryKeyIndex` returns are no longer frozen; `keysForLegendEntry` and the legend events still give frozen lists.
- 47d0d1c: A canvas chart draws opaque lines with more than 2,000 points in less time. For three lines with 10,000 points each, an update falls from about 26 ms to 18 ms. A few pixels at the edge of such a line can get a slightly different shade.

  Migration: none — internal performance work.

- 05b4afa: A parent update of a chart with `GeomMap` copies and compares the map rows faster. For a world map with 99,000 rows this work takes about 22 ms instead of 64 ms in Node, and 12 ms instead of 105 ms in Bun.
- 4c29388: A pointer move no longer compares the rows of a map in the `layers` prop. With 100,000 coordinates, a move takes 1.8 ms instead of 11.7 ms.
- 5c876eb: `GGPlot` copies the rows of a chart one time instead of two times. Layers that use the same rows share one copy, and rows that are equal to the drawn rows are compared but not copied. In Node, the copy for five layers that share 100,000 rows takes 8 ms instead of 139 ms.

  The experimental function `samePlot` is gone from `@ggts-sh/compose`. Give the drawn plot to `assemblePortableSpec` as `drawn`, and compare the result with `sameValue`.

- 2d0c3c4: On a chart with a stepped color legend, the first hover finds the step of a mark from its own row. It no longer reads all rows. With 30,000 points, the first hover takes about half the time.

  `createLegendMarkPreview` in `@ggts-sh/core/interaction` takes the render model as an optional fourth argument.

- a6de5bf: A chart no longer paints a canvas again when a move between legend entries changes nothing on that canvas, for example a cloud of plain points behind lines that the legend names.
- 8eef409: A selection or a legend focus on lines, areas, and bars no longer computes a ring for each mark, because these marks never show one. For 100,000 line points with half of them selected, this step takes 6 ms instead of 26 ms in Node, and 14 ms instead of 62 ms in Bun.
- 2aa7d3a: The first zoom step takes about half the time, and a zoom reset shows the chart without a new run. Before, the first step computed the statistics and scales of the unzoomed chart again, and the reset did the same. In `svelte`, a chart with an active legend filter repeated this work for each zoom step.

  `prepareZoomPipeline(spec, options)` in `@ggts-sh/core` prepares an unzoomed plot and all zooms into it.

- Updated dependencies [adeb08b]
- Updated dependencies [43eb669]
- Updated dependencies [aaf6731]
- Updated dependencies [2a1192e]
- Updated dependencies [aef4336]
- Updated dependencies [d518898]
- Updated dependencies [2a3b774]
- Updated dependencies [5064b49]
- Updated dependencies [ee36e68]
- Updated dependencies [283a583]
- Updated dependencies [47d0d1c]
- Updated dependencies [05b4afa]
- Updated dependencies [04089c8]
- Updated dependencies [13b361b]
- Updated dependencies [5c876eb]
- Updated dependencies [f54af9f]
- Updated dependencies [92fc6e4]
- Updated dependencies [020c4aa]
- Updated dependencies [626502e]
- Updated dependencies [47c5c09]
- Updated dependencies [fdeed2c]
- Updated dependencies [f1db1c6]
- Updated dependencies [6ce54c4]
- Updated dependencies [2d0c3c4]
- Updated dependencies [3fa972a]
- Updated dependencies [a6de5bf]
- Updated dependencies [8eef409]
- Updated dependencies [2aa7d3a]
  - @ggts-sh/core@0.59.1
  - @ggts-sh/spec@0.59.1
  - @ggts-sh/compose@0.59.1

## 0.59.0

### Patch Changes

- 45b966f: A chart with marks on canvas keeps its SVG axes, legends, and labels when an update does not change them. Before, each new data set made all of them again. In Chromium, an update of 5,000 points under 1,000 labels that stay the same takes 5 to 7 ms instead of 18 ms.

  Migration: none — the same SVG.

- fcb0a9d: An update of an SVG chart keeps its text and label marks. Before, `react` and `mountSceneSvg` made all text elements again for each update, and the browser had to lay out each text again. Now text that did not change costs nothing, and text that moved or changed its style keeps its element. In Chromium, an update of 500 points next to 2,000 labels that stay the same takes 5 ms instead of 20 ms.

  Migration: none — the same SVG.

- 7520d11: Report equal and invalid row keys to `ondiagnostic` again when a new chart size shows rows that were hidden before, for example labels with `checkOverlap`. In 0.58.1, the chart gave no reason why a row with such a key has no interaction.

  When a new size shows other rows, the chart checks all its row keys again. It then repeats earlier reports, and an error of the key function arrives at the new size, as in 0.58.0. When a new size shows the same rows, the chart checks and reports nothing again, as in 0.58.1.

  `@ggts-sh/core/interaction` has a new function, `sameSourceRows`. It tells whether two sizes of one chart show the same rows. It replaces the option `keepPriorKeys` of `resolveSemanticKeysForPlot`, which is gone.

  Migration: none — internal change of an experimental function.

- 08aa95a: A new chart size keeps the row keys, masks, legend index, and interval rows of its marks. A chart with a selection, an emphasis, a stored interval, or a legend focus now takes about as long to resize as a chart without one. A shared controller also keeps its list of intervals until an interval changes, so a new selection or emphasis does not evaluate a stored interval again.
- Updated dependencies [fcb0a9d]
- Updated dependencies [7520d11]
- Updated dependencies [808ee60]
- Updated dependencies [5d04b85]
- Updated dependencies [fc15ee6]
- Updated dependencies [08aa95a]
- Updated dependencies [ccbb3ee]
  - @ggts-sh/core@0.59.0
  - @ggts-sh/spec@0.59.0
  - @ggts-sh/compose@0.59.0

## 0.58.1

### Patch Changes

- 80157de: Keep the chart when its parent passes equal rows again. In React, `data={rows.filter(…)}` makes a new array with equal rows on each render of the parent. In Svelte, `data={view.rows}` signals again each time another part of `view` changes. Both built and drew the chart again: 32,000 points with a tooltip took 34 to 39 ms, and now take 3 to 4 ms. A row that the parent changed in place still draws in both packages, as before. `onrender` no longer runs for equal rows, because nothing is drawn. An equal `layers` prop of a Svelte chart also keeps the chart.

  A Svelte server render copies the rows once instead of 6 or 7 times: 32,000 rows took 52 to 84 ms, and now take 29 to 35 ms.

  Migration: none — internal performance improvement.

- a5a78d5: A chart that gets a new width or height is faster. The chart keeps its data, statistics, and scales, and repeats only the layout and the marks. In React, a histogram of 100,000 rows takes about 2 ms for each new width instead of 15 ms.

  `preparePipeline(spec, options)` in `@ggts-sh/core` does the work that does not depend on the size. It returns a function that builds the chart at one size, as `runPipeline` does. `trainZoomBaseline` no longer takes a width and a height.

  A chart that has too many colors now keeps the `palette-exhausted` warning in `model.warnings` after a new size.

  Migration: none — internal performance improvement.

- 3c0c69a: Change the `ariaLabel` of a chart without a new paint of its marks. Before, a canvas chart drew every mark again when only the label changed.

  Migration: none — internal performance improvement.

- ac61776: An interactive chart that gets a new width or height is faster. A row keeps its key for all sizes of the chart, so the chart does not call the key function again. In Svelte, a chart without interaction reads no row keys. In React, a box plot of 100,000 rows with a tooltip takes about 1 ms for each new width instead of 64 ms.

  A chart reports equal or changed keys one time for its data, not again for each size. In React, this is now true for all reports to `ondiagnostic`. A Svelte chart without interaction does not report them, as in React.

  `resolveSemanticKeysForPlot` in `@ggts-sh/core/interaction` has a new option, `keepPriorKeys`, for another size of the same chart.

  Migration: none — internal performance improvement.

- 994009c: Legend hover, selections, and brushes are fast on curves that summarize many rows, such as density curves, fit lines, and violins. Each vertex searched the complete list of rows again. With four density curves over 16,000 rows, setting a selection takes about 4 ms in React instead of 0.7 s.

  Migration: none.

- 22bb987: Keep a Svelte chart when its parent makes equal props again. Before, a prop such as `y={view.y}` built and drew the chart again each time another part of `view` changed, for example the row under the pointer. This applies to the mapping, the settings of geoms, scales, labels, guides, and themes. Rows still draw each time that `data` changes, also when it is the same array. React already did this, and both packages now use one comparison.

  Migration: none — internal performance improvement.

- 07677a7: Change the zoom of a chart with half of the work. Each zoom step computed the complete unzoomed chart too, only to know the domains for a reset. That run now happens one time, and again when the data or a legend filter changes. For 100,000 points a later zoom step computes in about 21 ms instead of 38 ms.

  Migration: none — internal performance improvement.

- Updated dependencies [1a795af]
- Updated dependencies [5fca2c6]
- Updated dependencies [80157de]
- Updated dependencies [89a3bb9]
- Updated dependencies [cae57dd]
- Updated dependencies [b9c9a11]
- Updated dependencies [a5a78d5]
- Updated dependencies [f2fcf9a]
- Updated dependencies [6487b5e]
- Updated dependencies [ac61776]
- Updated dependencies [14ec109]
- Updated dependencies [7179843]
- Updated dependencies [994009c]
- Updated dependencies [af9b112]
- Updated dependencies [bb47b47]
- Updated dependencies [22bb987]
- Updated dependencies [9232eb8]
- Updated dependencies [07677a7]
  - @ggts-sh/core@0.58.1
  - @ggts-sh/compose@0.58.1
  - @ggts-sh/spec@0.58.1

## 0.58.0

### Minor Changes

- d4d0130: Render charts from rows with many fields faster. The pipeline now builds the column of a field at its first read, so fields that the chart does not use cost almost nothing, also in facets. `ColumnTable` has a new method `row(index, field?)`.

  If you call `runPipeline` with your own rows and change them in place afterwards, `model.row()` can show the changed values. Data in columns already worked like this.

  Migration: none — additive.

- 1247f96: Resolve the data keys of a chart with `key` (Svelte) or `identity` (React) faster, and without a text for each row. In `@ggts-sh/svelte`, the keys of replaced data no longer stay in memory for the life of the chart. If a chart gets an earlier data array again, its rows start without stored keys, as in `@ggts-sh/react`.

  Migration: <https://ggts.sh/guide/upgrading#data-keys-resolve-by-row-number>

- 463e34f: Resolve data keys and legend keys faster on data with many fields: only the necessary field of each row is read. `model.row(index, field)` now accepts a field name and gives a row with only that field.

  Migration: none — additive.

### Patch Changes

- 6b563a7: Make an interval brush faster: a move without `onselect` or `oninteraction` no longer collects the selected rows. In Svelte, a move with a listener no longer builds a record for each selected row.
- e685aeb: Make the first hover faster on charts that combine a layer such as points with a statistic layer such as a fit line.
- 6fa8685: Build the index from legend entries to data keys only when the reader first uses a legend entry or a mark. Before, `@ggts-sh/svelte` built it for each new model of a chart with `key` and a legend, and `@ggts-sh/react` built it for each new model of a chart with legend focus or a legend filter. A legend filter in `@ggts-sh/react` no longer builds it at all.

  Migration: none.

- 0814ae0: Update charts with row keys (`identity` or `key`) faster when the pointer is not on the chart. The index for pointer queries is now built at the first pointer query, not when the keys are read.
- 3ca6343: Build the index of data keys for the legend faster. This index is made at the first hover, focus, or filter of a legend entry, and again when the data changes while an entry is active.
- 65b89fc: Keep the chart when a parent render passes an equal inline `aes` or `layers` prop to `GGPlot`. Before, `aes={{ x: "displ", y: "hwy" }}` made a new object on each parent render, and the chart was built again. The comparison is the same as for child layers: `data` counts as equal only if it is the same object. If you change rows in place, pass a new array to update the chart.
- 9869af0: Fix a complete redraw for each parent render when `<Inspect>` has an inline `content` function. The chart now keeps its model and its canvas, does not call `onrender` again, and the tooltip uses the newest function. An inline `identity` function that gives the same keys no longer rebuilds the marks for inspection and selection.
- b7088d2: Draw SVG charts in the browser about twice as fast. A client mount wrote the complete SVG two times, and each new model rewrote the ids of all marks and cleared the opacity of all marks. Server rendering and hydration do not change.
- 4bdee62: Copy row data faster when a chart is built from an array of rows. Charts with new data render sooner.
- 0dde032: Make legend focus, stored emphasis, and stored selection faster on charts with many points. In Svelte, the overlay no longer makes DOM nodes for points that show no ring, and the list of focused keys is no longer a reactive proxy.
- Updated dependencies [e685aeb]
- Updated dependencies [04008f3]
- Updated dependencies [87d7485]
- Updated dependencies [a8f8574]
- Updated dependencies [1844874]
- Updated dependencies [6f0e7da]
- Updated dependencies [ac2a97a]
- Updated dependencies [d4d0130]
- Updated dependencies [e297945]
- Updated dependencies [0814ae0]
- Updated dependencies [3ca6343]
- Updated dependencies [2c9681c]
- Updated dependencies [6771692]
- Updated dependencies [4bdee62]
- Updated dependencies [1247f96]
- Updated dependencies [463e34f]
- Updated dependencies [0dde032]
- Updated dependencies [75fb0ce]
- Updated dependencies [1c20bbb]
- Updated dependencies [7639675]
  - @ggts-sh/core@0.58.0
  - @ggts-sh/spec@0.58.0
  - @ggts-sh/compose@0.58.0

## 0.57.0

### Minor Changes

- b4f1563: Keep the tooltip visible and steady while the pointer moves.

  - Bars, columns, and histograms now have contiguous hit areas. Each area crosses the full panel and ends at the midpoint of the gap to the next bar, so the tooltip passes from bar to bar without a flicker. The space above a short bar shows its tooltip too. Bars in a radial coordinate are not changed.
  - The tooltip card follows the pointer. Before, it stayed at the mark and jumped when the next mark was at a different height. For the keyboard and touch it stays beside the mark.
  - Only the viewport limits the card. Before, the chart did, and the card changed side in the middle of the chart. The card is now in the browser top layer, so it can extend past a small chart and past a container with `overflow: hidden`.
  - A second tap on the same mark closes a tooltip that a tap pinned.

  Migration: <https://ggts.sh/guide/upgrading#the-tooltip-follows-the-pointer>

### Patch Changes

- Updated dependencies [edf32c3]
- Updated dependencies [25367a1]
- Updated dependencies [68b758e]
- Updated dependencies [84bfacb]
- Updated dependencies [b4f1563]
  - @ggts-sh/spec@0.57.0
  - @ggts-sh/core@0.57.0
  - @ggts-sh/compose@0.57.0

## 0.56.1

### Patch Changes

- 0eab467: Keep the keys of a stored interval between pointer moves. A chart with a stored interval and many points now answers a pointer move without a new scan of all points.

  Migration: none — internal performance optimization; no public API changes.

- Updated dependencies [c0135d2]
- Updated dependencies [8e1c54c]
- Updated dependencies [7736fa0]
- Updated dependencies [b2d964b]
- Updated dependencies [11df3c4]
- Updated dependencies [17c9a70]
- Updated dependencies [f935780]
  - @ggts-sh/core@0.56.1
  - @ggts-sh/spec@0.56.1
  - @ggts-sh/compose@0.56.1

## 0.56.0

### Minor Changes

- 96f56b2: Add declarative `label`, `labelAlign`, `labelOffset`, and `halo` params to annotation-form rule, hline, and vline layers (#2096). Labels follow continuous, temporal, log, and discrete intercepts without manual opposite-axis coordinates, are clamped to panel bounds, and render through PortableSpec, fluent builders, React, Svelte, and headless SVG. The skill reference includes an observed-vs-projected recipe composed from ordinary rect, rule, line, and point layers.

  Migration: none — additive; labels remain omitted by default.

- 0658348: Add `theme.yTitlePosition: "rotated" | "top"`. The `"top"` option draws the vertical-axis title horizontally above the panel grid and reclaims the rotated title's left-margin gutter in single-panel and faceted plots. The default and explicit `"rotated"` option preserve existing output.

  Migration: https://ggts.sh/guide/upgrading

- f99dec0: Report band-geom guide advisories against explicit inspect crosshair overrides while preserving mode advisories when crosshair is `"none"`.

  Migration: none — additive

- fd04907: Add `theme.titlePosition` and `theme.captionPosition` with `"plot" | "panel"` alignment, plus `theme.captionAlign: "left" | "right"`. Appearance edition 4 aligns web-native captions left by default; edition-3 specs and print-parity themes keep right alignment. Titles, subtitles, and captions now wrap losslessly into measured SVG lines at narrow widths, with matching layout space in headless, React, and Svelte rendering.

  Migration: https://ggts.sh/guide/upgrading

- a5ab37d: Add `position="repel"` to text and label geoms with deterministic measured one-axis relaxation, optional leader segments, and reserved right-edge label gutters. Text and label geoms now support `stat="manual"`, including `fun="last"` for endpoint labels.

  Migration: none — additive. Existing specs and layouts are unchanged unless they opt into `position="repel"`.

- 4ce8ffd: Add endpoint-pinned position breaks with collision-aware `includeEndpoints` and inward edge-tick anchors. Add the compact `sparkline` theme and `ThemeSparkline` component, with applicable panel and axis-title advisories for microcharts and four-digit year axes (#2093).

  Migration: none — additive; existing specs continue to render without opting into the new scale options or theme.

### Patch Changes

- Updated dependencies [96f56b2]
- Updated dependencies [cf6c7a4]
- Updated dependencies [0658348]
- Updated dependencies [f99dec0]
- Updated dependencies [fd04907]
- Updated dependencies [a5ab37d]
- Updated dependencies [1be4615]
- Updated dependencies [8ef45de]
- Updated dependencies [4ce8ffd]
  - @ggts-sh/spec@0.56.0
  - @ggts-sh/core@0.56.0
  - @ggts-sh/compose@0.56.0

## 0.55.0

### Minor Changes

- b97a717: Add `focus` and `filter` host interactions to `<GuideColorsteps>` in Svelte and React (#2097). Binned colorsteps preview and commit emphasis for rows in the selected bin, highlight the containing bin on mark hover without requiring `<Inspect>`, support keyboard and linked-controller interaction, and filter rows by serializable numeric bin ranges. Automatically trained bins stay stable as filters change the visible rows, and `GeomBin2d` supports emphasis and filtering by post-stat `count`. Continuous colorbar ramps remain static and retain `INTERACTION_LEGEND_DISCRETE_ONLY` for both focus and filter.

  Migration: none — additive; the guide props are optional. `LegendFilterClause` now optionally carries `bins` for colorsteps and `source: "stat"` for aggregate fields; discrete clauses continue to carry only `values`.

### Patch Changes

- Updated dependencies [b97a717]
  - @ggts-sh/core@0.55.0
  - @ggts-sh/compose@0.55.0
  - @ggts-sh/spec@0.55.0

## 0.54.0

### Minor Changes

- bcb0985: Add client-side `exportSvg()` and `exportPng()` instance methods to `<GGPlot>` in both adapters. Exports re-render at optional dimensions, resolve host theme variables, omit interaction chrome and `data-export-exclude` elements, and rasterize PNGs at a configurable scale (default `2`).

  Migration: none — additive client export APIs; existing plots require no changes.

- acd24d2: Add `halo`, `haloWidth`, and `haloColor` to text, label, and sf-text layers (#2094). Halos use SVG `paint-order="stroke"` with rounded joins; the default 3px stroke follows `theme.panel`, then `theme.paper`, then white for transparent themes. Portable specs, fluent builders, Svelte, and React all forward the same settings.

  Migration: none — additive; halos remain off by default.

### Patch Changes

- 76a2d13: Thin high-cardinality band axes as one unit: when automatic label layout hides a category's label, omit its grid line, tick group, and standalone SVG `<title>` too. Retained ticks keep their complete label in `<title>` for assistive technology, and the semantic guide plan still contains every category. Explicit label-only modes keep their grid and tick chrome. Axis DOM now scales with the labels that fit the panel rather than the number of categories.
- Updated dependencies [bcb0985]
- Updated dependencies [76a2d13]
- Updated dependencies [6a141aa]
- Updated dependencies [acd24d2]
- Updated dependencies [5fa8d01]
  - @ggts-sh/core@0.54.0
  - @ggts-sh/spec@0.54.0
  - @ggts-sh/compose@0.54.0

## 0.53.0

### Minor Changes

- 0c77ce9: Add x/y crosshair axis readouts and crosshair-only inspection (#2086). `mode="xy"` now paints both axis readouts at the crosshair edges, and every `PlotInspectionChange` carries `axisLabels` (`{ x, y }`), the focus position formatted by the trained axis formatters. A new `crosshair` option on `<Inspect>` / `InspectOptions` (`"x" | "y" | "xy" | "none"`, default follows `mode`) picks the painted guides independently of hit resolution: `crosshair="xy"` with `mode="x"` locks pointer hits to the x axis while painting both guides and readouts. A new `tooltip` option (default `true`) mounts no tooltip card when `false`, so crosshair-only inspection needs no CSS override; pinning, keyboard traversal, and `oninspect` are unchanged.

  Migration: none — additive; both new options are optional and `axisLabels` only adds a field to inspection events.

### Patch Changes

- ebcdc9e: Stop repainting every canvas mark on each pointer move when `muteSiblings` is set and the pointer crosses points, paths, segments, or glyphs in `@ggts-sh/react`. The host applied the option to every mark kind, where the Svelte host and the `InspectOptions` documentation apply it to sibling bars and columns only. On 100,000 points, a hover move went from 70 ms to 0.9 ms in a headless Chromium test. Hovering those marks with `muteSiblings` now shows the tooltip and hover chrome only. Rect marks such as bars, columns, and tiles keep the sibling de-emphasis, and their hover cost does not change.

  The keys behind the interaction masks are also memoized on their inputs, so a pointer move with a large selection no longer copies and compares every selected key.

  Migration: none for bars and columns. A React chart that set `muteSiblings` on another mark kind no longer mutes the other marks on hover. This includes a chart with a legend entry emphasized: Svelte lifts a hovered mark of any kind out of that mute, and `@ggts-sh/react` now leaves points, paths, segments, and glyphs muted there, where it lifted them before.

- a3e9c71: Fix hovering a `segment` mark so it no longer paints a hollow `gg-hover-ring` at the geometric midpoint of the stem, where no data vertex exists (#2085). `hoverChromeForKind("segments")` now returns `"none"`, matching `presentationChromeForKind("segments")`, so lollipop, dumbbell, and milestone-stem layers draw no hover chrome, like rects and other region marks, instead of a floating point ring. The function now derives its result from `presentationChromeForKind` so the hover and selection chrome mappings cannot drift apart again; open path strokes and a missing kind keep their ring.

  Migration: none.

- Updated dependencies [0c77ce9]
- Updated dependencies [a3e9c71]
  - @ggts-sh/core@0.53.0
  - @ggts-sh/compose@0.53.0
  - @ggts-sh/spec@0.53.0

## 0.52.0

### Minor Changes

- 15dc773: Remove the built-in tool rail (`.gg-tool-rail` / `.gg-plot-controls`) and inline bounds editor (`.gg-bounds-editor`) from `<GGPlot>`, along with the `@ggts-sh/core/interaction` exports `shouldShowToolRail`, `ShowToolRailInput`, `boundsEditorInputForScale`, `BoundsEditorInput`, `BoundsEditorInputForScaleOptions`, `formatBoundsDraft`, `validateBoundsDraft`, `BoundsDraft`, `BoundsDraftErrors`, `BoundsDraftValidation`, `BoundsAxis`, `BoundsAction`, `BoundsInputSource`, and `PreciseBoundsApplyEvent`.

  Direct gestures now compose without built-in mode switching: hover inspection stays active alongside point selection, interval selection, and brush zoom; `select` and `zoom` activate their primary gesture by default; and `Delete`/`Backspace` clears the active selection when point or interval selection mode is active. Bind the controlled `tool` prop (`"inspect" | "point" | "select-area" | "zoom-area"`) from your own UI when combining conflicting drag gestures such as interval selection and brush zoom.

  Migration: <https://ggts.sh/guide/upgrading#removed-the-built-in-tool-rail>

### Patch Changes

- Updated dependencies [15dc773]
  - @ggts-sh/core@0.52.0
  - @ggts-sh/compose@0.52.0
  - @ggts-sh/spec@0.52.0

## 0.51.2

### Patch Changes

- 118373a: Defer client render-time pipeline and validation errors in `@ggts-sh/react` until layout effects settle the layer registry. Swapping or removing grammar children in the same render as dependent plot props, or revealing hidden `<Activity>` grammar children with dependent props such as controlled `zoom`, now renders the committed children without throwing. Errors that still apply after layout effects settle still reach the nearest error boundary, and SSR still throws synchronously during `renderToString`.

  Migration: none.

- Updated dependencies [9913ddf]
  - @ggts-sh/core@0.51.2
  - @ggts-sh/compose@0.51.2
  - @ggts-sh/spec@0.51.2

## 0.51.1

### Patch Changes

- c77c0d1: Fix declarative layers in `@ggts-sh/react` so that a chart publishes and paints only child props that React committed, or that render together with the plot's own props. A suspended transition can no longer leak a sibling's pending layer props into an urgent update. A render that React discards can no longer leave a duplicate layer, so React 18 StrictMode in development keeps one layer per child. A model that a child commit replaces is not painted, does not reach `onrender`, and does not keep its palette slots. A plain mount now calls `onrender` once, not twice.

  Migration: none.

- @ggts-sh/compose@0.51.1
  - @ggts-sh/core@0.51.1
  - @ggts-sh/spec@0.51.1

## 0.51.0

### Patch Changes

- Updated dependencies [a318ec0]
- Updated dependencies [1c1363d]
- Updated dependencies [0ce332d]
  - @ggts-sh/spec@0.51.0
  - @ggts-sh/core@0.51.0
  - @ggts-sh/compose@0.51.0

## 0.50.0

### Patch Changes

- Updated dependencies [138f3b5]
  - @ggts-sh/spec@0.50.0
  - @ggts-sh/core@0.50.0
  - @ggts-sh/compose@0.50.0

## 0.49.1

### Patch Changes

- bf75320: Speed up large legend filter controls by reusing the mapped field and selected values for each scale.
- 1c02cf7: Skip crosshair geometry work during exact hover so dense text layers do less work on pointer movement.
- b23870d: Speed up rerenders of plots with many declarative layers by comparing each updated layer descriptor once per commit.
- Updated dependencies [24a6c5f]
- Updated dependencies [e361bd6]
- Updated dependencies [f6bd3b0]
- Updated dependencies [f9ae757]
- Updated dependencies [a1fa157]
- Updated dependencies [25a27d2]
- Updated dependencies [547c8cb]
- Updated dependencies [1464895]
- Updated dependencies [554ce46]
- Updated dependencies [b170e2d]
- Updated dependencies [d3ea488]
- Updated dependencies [27a52e5]
- Updated dependencies [672606d]
- Updated dependencies [b0c75f9]
- Updated dependencies [2dd797c]
- Updated dependencies [43ff6f0]
- Updated dependencies [6f06e9c]
- Updated dependencies [c8f69da]
- Updated dependencies [fdda805]
- Updated dependencies [7cdbda8]
- Updated dependencies [1c607e1]
- Updated dependencies [9a4b700]
- Updated dependencies [206f6a7]
- Updated dependencies [2f5df4f]
- Updated dependencies [aace929]
- Updated dependencies [d23df7f]
  - @ggts-sh/core@0.49.1
  - @ggts-sh/spec@0.49.1
  - @ggts-sh/compose@0.49.1

## 0.49.0

### Patch Changes

- Updated dependencies [2987f0a]
- Updated dependencies [eceb215]
- Updated dependencies [986e5c8]
- Updated dependencies [7fb7d74]
- Updated dependencies [cec2c22]
- Updated dependencies [6d0a6b8]
- Updated dependencies [4cdc6ee]
- Updated dependencies [ad04679]
- Updated dependencies [2b1d75d]
- Updated dependencies [cdbb11e]
  - @ggts-sh/spec@0.49.0
  - @ggts-sh/core@0.49.0
  - @ggts-sh/compose@0.49.0

## 0.48.3

### Patch Changes

- @ggts-sh/compose@0.48.3
  - @ggts-sh/core@0.48.3
  - @ggts-sh/spec@0.48.3

## 0.48.2

### Patch Changes

- d6a3020: A click on an entry of the second legend now presses that entry in the React host when two legends have entries with the same rows. The React host used to press the matching entry of the first legend. When emphasis keys from a controller match two entries, the React host now presses none, as the Svelte host does.
- Updated dependencies [0778dba]
- Updated dependencies [4c48a38]
- Updated dependencies [d4b3d6e]
- Updated dependencies [0e6ec1b]
- Updated dependencies [295bcb9]
- Updated dependencies [d6a3020]
  - @ggts-sh/core@0.48.2
  - @ggts-sh/compose@0.48.2
  - @ggts-sh/spec@0.48.2

## 0.48.1

### Patch Changes

- ce6e8d4: Stop walking every source row on each hover of a stat mark. Smooth and density lines have many vertices that share one list of source rows, and each pointer move walked that list again. At 100k rows, a hover along a smooth line now takes under 1 ms, from about 58 ms in React and 24 ms in Svelte. In React, a selection change on such a line takes about 4 ms, from about 1.5 s, because the hook no longer walks the rows once per vertex. Inspection results do not change. Snapshots of the same line now share one frozen `sourceKeys` array, so compare its contents and not its identity. `@ggts-sh/core/interaction` adds the experimental `createSourceKeysCache`, and `materializeInspection` takes an optional cache as a last argument.
- 90da79a: Stop rebuilding the interaction overlay and the pressed legend state on each pointer move. Each move copied every candidate, looked up the selected and emphasized anchors again, and built new key sets for each legend entry. On a 100k-point chart, a hover move goes from 16 ms to 1 ms, from about 240 ms to about 2 ms with 30k points selected, and from about 76 ms to about 2 ms with a legend entry pressed. Rendered output does not change.
- 9277260: Stop rebuilding SVG markup when only the interaction masks change on a canvas chart. Each paint for a selection, an emphasis, a legend press, or a `muteSiblings` hover rebuilt the SVG of the axes and labels and compared it with the DOM. On 7 years of daily bars, a `muteSiblings` hover move goes from 19 ms to 2 ms. Charts with few SVG nodes do not change. Rendered output does not change. An outside edit to that SVG, such as one from a browser extension, now stays until the scene changes, where each paint used to undo it.
- Updated dependencies [ce6e8d4]
- Updated dependencies [1895671]
- Updated dependencies [1789dd4]
- Updated dependencies [d4d2d3e]
- Updated dependencies [2c682e8]
- Updated dependencies [fd27a43]
- Updated dependencies [e217bb4]
- Updated dependencies [0723e4a]
  - @ggts-sh/core@0.48.1
  - @ggts-sh/compose@0.48.1
  - @ggts-sh/spec@0.48.1

## 0.48.0

### Patch Changes

- Updated dependencies [0747ef9]
- Updated dependencies [3a31b29]
- Updated dependencies [4da628c]
- Updated dependencies [c271088]
  - @ggts-sh/core@0.48.0
  - @ggts-sh/spec@0.48.0
  - @ggts-sh/compose@0.48.0

## 0.47.0

### Patch Changes

- Updated dependencies [00e1f32]
- Updated dependencies [00e1f32]
  - @ggts-sh/spec@0.47.0
  - @ggts-sh/core@0.47.0
  - @ggts-sh/compose@0.47.0

## 0.46.0

### Patch Changes

- Updated dependencies [d13aa0b]
  - @ggts-sh/spec@0.46.0
  - @ggts-sh/core@0.46.0
  - @ggts-sh/compose@0.46.0

## 0.45.0

### Patch Changes

- Updated dependencies [ede3ce2]
- Updated dependencies [5d793ac]
- Updated dependencies [e5a62ce]
  - @ggts-sh/spec@0.45.0
  - @ggts-sh/core@0.45.0
  - @ggts-sh/compose@0.45.0

## 0.44.0

### Minor Changes

- 0042a00: Add three ggplot2 parity features for grouped charts (#1825):

  - `facet.space` (`"fixed"`, `"free"`, `"free_x"`, `"free_y"`) on the grid form sizes each column or row by the length of its scale, as in `facet_grid(space = ...)`. `<FacetGrid space>` passes it through. `space` on the wrap form fails with `facet-space-without-grid`.
  - `rule`, `hline`, and `vline` take a constant `params.linetype`, as in `geom_hline(linetype = "dashed")`. A constant `aes.linetype` still wins.
  - Position-scale `labels` accepts an array of strings that names each explicit break in order. A length mismatch, or an array without explicit `breaks`, fails with `scale-labels-breaks-length`.

  Migration: none — additive

- 1ce2b48: Add `@ggts-sh/svelte/lean` and `@ggts-sh/react/lean`. These entries export the same API as the default entries but do not call `registerBasic()` on import. Apps register only the geoms and scale kinds their charts use. A point and line Svelte chart drops from 231.5 KB to 205.7 KB gzip; a React scatter drops from 187.4 KB to 157.7 KB. Both entries and the default entries now re-export the per-family register functions (`registerBasicPoints`, `registerOrdinalColor`, `registerDefaultOrdinalColor`, …), and `@ggts-sh/core` exports `registerDefaultOrdinalColor` from its main entry. Migration: none — additive. The default entries keep their behavior.

### Patch Changes

- Updated dependencies [0042a00]
- Updated dependencies [1ce2b48]
- Updated dependencies [f413d5f]
- Updated dependencies [50ffc5e]
  - @ggts-sh/spec@0.44.0
  - @ggts-sh/core@0.44.0
  - @ggts-sh/compose@0.44.0

## 0.43.2

### Patch Changes

- ca0841c: Suppress non-informative constant identity and single-entry manual paint fields from default Inspect tooltip rows and exclude identity paint from axis-group series labels while retaining full fields on public inspection snapshots (#1844).
- Updated dependencies [ca0841c]
- Updated dependencies [18412d6]
  - @ggts-sh/core@0.43.2
  - @ggts-sh/compose@0.43.2
  - @ggts-sh/spec@0.43.2

## 0.43.1

### Patch Changes

- 3e1cf25: Match Svelte default inspect tooltip chrome, solid crosshair guides with axis values, and in-legend focus targets. Share theme, guide, tooltip, and legend layout policies through core. Resume transient inspection immediately when unpinning with the pointer.
- Updated dependencies [866a052]
- Updated dependencies [3e1cf25]
  - @ggts-sh/core@0.43.1
  - @ggts-sh/compose@0.43.1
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
  - @ggts-sh/core@0.43.0
  - @ggts-sh/compose@0.43.0

## 0.42.0

### Minor Changes

- c390b04: Add `@ggsvelte/react`, a React DOM adapter over the same core pipeline and ggplot2 names as `@ggsvelte/svelte`. Shared spec assembly lives in `@ggsvelte/compose`.

  Migration: none — additive

### Patch Changes

- Updated dependencies [c390b04]
  - @ggsvelte/compose@0.42.0
  - @ggsvelte/core@0.42.0
  - @ggsvelte/spec@0.42.0
