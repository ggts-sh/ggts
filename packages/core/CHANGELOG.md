# @ggts-sh/core

## 1.0.0

### Major Changes

- 078fade: Release ggts `1.0.0` across `@ggts-sh/spec`, `@ggts-sh/core`, `@ggts-sh/compose`, `@ggts-sh/svelte`, `@ggts-sh/react`, `@ggts-sh/cli`, and `@ggts-sh/skill`.

  - Public root and subpath exports follow Semantic Versioning ([ADR-0027](https://github.com/ggts-sh/ggts/blob/main/docs/decisions/0027-semantic-versioning.md)); JSDoc marks exceptions `@experimental` or `@deprecated`. Cross-package helpers live in `@ggts-sh/{spec,core,compose}/internal` outside SemVer, keeping root entries to public API ([ADR-0028](https://github.com/ggts-sh/ggts/blob/main/docs/decisions/0028-internal-entries.md)).
  - Lock `PortableSpec` JSON Schema `v1` (`https://ggts.sh/schema/v1.json`, with `v0.json` as an alias). Ship `validate()` and `lintSpec()` structured diagnostics, DOM-free headless SVG rendering, hybrid SVG/canvas rendering, and the `ggts check` and `ggts render` CLI loop.
  - Align React and Svelte 5 `Coord*` exports (including `CoordCartesian`, `CoordEqual`, and `CoordTransform`), order dodged bars, columns, boxplots, and violins by trained discrete color or fill scale domain across categories, and stop installing the temporal runtime on barrel import: date scale components call `installTemporal()` on render so unbundled SSR and bundled builds produce identical axes. Charts without a date scale component that parse non-ISO dates or format date ticks must call `installTemporal()`.

  Migration: <https://ggts.sh/guide/changelog>

### Minor Changes

- 7036579: Stop installing the temporal runtime on module load of `@ggts-sh/react` and `@ggts-sh/svelte` temporal scale shells. Each date scale component calls `installTemporal()` when it renders, so unbundled SSR and bundled builds produce identical axes for date-like and ISO columns. Add the `temporal-runtime-missing` advisory in `@ggts-sh/core` naming `installTemporal()` when an auto-detected ISO date or date-like string column renders without the temporal runtime. Update the skill temporal-scales note to match render-time installation.

  Migration: <https://ggts.sh/guide/temporal-scales#load-the-date-code>

### Patch Changes

- 00100fa: The catalogs of errors, warnings, and hints have no issue numbers and no notes for the developers of ggts. The skill links the Diagnostics page and the Schema page.

  Migration: none — internal: catalog and skill text only.

- a962a3c: Dodged bars, columns, boxplots, and violins keep one group order across categories and follow the trained discrete color or fill scale domain.

  Migration: none — bug fix.

- c01e487: Errors and warnings about color scales, style scales, categorical axis labels, and fixed-aspect coordinates link to guide sections that exist.

  Migration: none — internal documentation links.

- bb6311c: Export `CoordCartesian`, `CoordEqual`, and `CoordTransform` from `@ggts-sh/react` and `@ggts-sh/react/lean`, matching `@ggts-sh/svelte`. Type the `value` prop of React `Coord` as `CoordSpec | "flip"`. Re-export `CoordSpec` and `CoordTransformOptions` from `@ggts-sh/react` and `@ggts-sh/react/lean`. Drop the Svelte-only label from the unregistered coordinate transform error and note React `<CoordTransform>` self-registration in the skill reference.

  Migration: none — additive.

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

- 298de67: Charts that do not install the temporal runtime no longer include the code that only the runtime can reach: planned date axis ticks, and the reports for values that an explicit date parser rejects. A scatter chart is about 1.1 KB smaller (gzip) in the default, lean, and headless entries. Behavior does not change.
- a41a34f: Load band-axis tick layout, forced identity legends, and facet row partitioning only in builds that register them. A lean scatter chart shrinks by about 2 KB gzip. Charts, errors, and the registration API do not change.

  Migration: none.

- 88fd382: Make production bundles smaller with short error text and short private names. Bundlers that set the `production` export condition, such as Vite and webpack, now load a second build of `@ggts-sh/core`. That build has short text for render-time errors, warnings, and diagnostics. The text is a link to the errors reference and the values, for example `https://ggts.sh/guide/errors#invalid-aesthetic-constant size`. The build also has short names for private properties, which a debugger shows. A lean scatter chart shrinks by about 4 KB gzip, and a chart with the default registration by about 6 KB.

  Public names, types, chart output, `code`, `path`, and advisories do not change. Registration errors, spec validation errors, and the CLI keep their full text, and so do development servers and Node. Do not match on `message`; match on `code`.

  Migration: none.

- 1198905: Let bundlers drop color palettes and name tables that a chart does not use. A lean React scatter chart shrinks by about 3 KB gzip with esbuild, and by about 50 bytes with Vite.

  Migration: none.

- Updated dependencies [1198905]
  - @ggts-sh/spec@0.64.1

## 0.64.0

### Minor Changes

- 74f6f52: Add the `@ggts-sh/core/export` subpath export (`exportPlotSvg`, `exportPlotPng`, and export types) and load it on demand from `<GGPlot>` `exportSvg()` and `exportPng()` in `@ggts-sh/svelte` and `@ggts-sh/react` so initial chart bundles omit `dom/client-export`, `render-svg`, `pipeline/run-scene`, `editions-slim`, `theme-slim`, and (in Svelte) `render-svg-marks` and `render-svg-scene`.

  Split shared scene-chrome helpers into `render-svg-chrome.ts` and shared mark helpers (including `pointShape`) into `render-svg-mark-helpers.ts`, keeping re-exports from `render-svg-scene.ts` and `render-svg-marks.ts` intact.

  `<GGPlot>` `exportSvg()` returns `Promise<string>` instead of `string`. Update callers to `await plot.exportSvg(...)`. Both `exportSvg()` and `exportPng()` capture plot input before the dynamic import, so calling either without a rendered plot root rejects with `"Plot export requires a rendered plot."`. `@ggts-sh/core/dom` keeps re-exporting `exportPlotSvg` and `exportPlotPng`.

  Update `@ggts-sh/skill` references and package READMEs to document the async export methods and `@ggts-sh/core/export`.

  Migration: <https://ggts.sh/guide/upgrading#async-exportsvg-and-exportpng>

- a91d592: Load canvas mark drawers (and `CanvasA11y` in Svelte) on demand when a canvas stratum mounts, keeping them out of SVG-only initial bundles. Add the `@ggts-sh/core/canvas` subpath, the `registerCanvasPainter` / `getCanvasPainter` registry on `@ggts-sh/core/dom`, and the synchronous `registerCanvas()` helper on `@ggts-sh/core/canvas`, `@ggts-sh/svelte/lean`, `@ggts-sh/svelte`, `@ggts-sh/react/lean`, and `@ggts-sh/react`.

  Migration: none — additive.

- a8fb00f: Move facet partitioning/layout (including strip contrast), post-stat coordinate transform projection/tessellation, and polar/radial coordinate projection behind opt-in `registerFacets()`, `registerCoordTransform()`, and `registerPolar()` hooks.

  Migration: <https://ggts.sh/guide/upgrading#opt-in-facet-coord-transform-and-polar-registration>

- 88587b3: Add zero-interaction `GGPlotStatic` components to `@ggts-sh/svelte`, `@ggts-sh/svelte/lean`, `@ggts-sh/react`, and `@ggts-sh/react/lean`.

  `GGPlotStatic` renders `spec`, prop-driven plots, and declarative child layers without loading the interaction runtime, candidate store, tooltip, legend controls, or export helpers. It supports `spec`, `data`, `aes`, `layers`, `width`, `height`, `theme`, `labs`, `edition`, `ariaLabel`, `onrender`, `children`, and `resetScales()`.

  In `@ggts-sh/core`, `@ggts-sh/core/dom` exports `themeTokensToCss`, `themeTokensToCssVars`, `PlotThemeCssTokens`, `A11Y_TABLE_CAP`, `a11yMarkCount`, `a11yRows`, and `collectCanvasRowIndexes`, and `RenderModel.viewport` builds on first read through `installCandidates()`. In `@ggts-sh/compose`, `assemblePortableSpec` forwards `edition`.

  Migration: <https://ggts.sh/guide/upgrading#rendermodel-viewport-requires-installcandidates>

### Patch Changes

- @ggts-sh/spec@0.64.0

## 0.63.0

### Patch Changes

- f476b10: Compact font advance metrics, theme resolution, built-in theme presets, register-hint tables, inspect advisory templates, and named RGB contrast entries, and move `spokeEndpoints` and `applyBoxplotPosition` behind `registerSpoke()` / `registerBoxplot()` / `registerViolin()` hooks so lean bundles exclude them.

  Migration: none — internal implementation.

- d50c93e: Replace the `temporal-polyfill` runtime dependency with a built-in `Intl.DateTimeFormat` fallback, decouple lean ISO/config helpers from `temporal-parse.ts` and `scale-temporal-rules.ts`, and add an optional `resolveTemporalBound` hook on `structuralGateErrors` / `assertStructuralGate`. Full bundles and date-scale apps drop `temporal-polyfill` (~51 KB raw / ~17 KB gzip), and lean numeric bundles drop `temporal-parse.ts` and `temporal-parse-format.ts` (~7 KB raw / ~2.3 KB gzip).

  Migration: none — additive.

- Updated dependencies [4592b38]
- Updated dependencies [e5dfa29]
- Updated dependencies [d50c93e]
  - @ggts-sh/spec@0.63.0

## 0.62.0

### Minor Changes

- 4c64c57: Add `--id-prefix PREFIX` to `ggts render` (and `ggts check`) so rendered SVGs namespace their clip-path, gradient, filter, and strip-clip ids instead of colliding when multiple charts share one HTML document.

  The flag forwards `{ idPrefix }` to `sceneToSVGString`, matching `renderToSVGString(..., { idPrefix })`. Omitted or empty, ids stay `gg-*` and output stays byte-identical.

  Migration: none — additive

### Patch Changes

- @ggts-sh/spec@0.62.0

## 0.61.0

### Minor Changes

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

- 95dd2d2: Consolidate pre-pipeline legend capability merging into `@ggts-sh/compose` (`resolveLegendCapabilities`, `resolveLegendFocusCapability`, `resolveLegendFilterCapability`, `filterEntriesByChannels`, `legendMatchesChannels`, `isLegendFocusPropEnabled`, `isLegendFilterPropEnabled`), narrowing `filter.mode` on `LegendFilterLayerValue` and React `GuideLegend` / `GuideColorsteps` to `"include" | "exclude"` with runtime `TypeError` validation on invalid modes.

  Consolidate post-pipeline legend target geometry, filter transitions, focus transitions, and split key/step lookup into `@ggts-sh/core/interaction`:

  - Add `legend-target-geometry` with swatch-only vertical and horizontal colorsteps hit width (`Math.max(24, stepWidth)`), shared legend builder constants (`LEGEND_PADDING`, `LEGEND_TITLE_HEIGHT`, `LEGEND_ROW_HEIGHT`, `LEGEND_STEP_HEIGHT`), `legendTargetAriaLabel`, `resolveClearControlLayout`, and `shouldRevealClearControl`.
  - Split `legend-filter-entries` and `legend-filter-state` with shared `-0`/`0` `legendValueToken` normalization, `hasScaledConstantEntry`, atomic mode/remap clears, and programmatic reconcile events.
  - Add `legend-focus-machine` with implicit `markPreview` for any focused `steps` legend, `fullLabel ?? label` focus event labels, empty-key suppression, controller-emphasis preview guard, and per-channel discrete-only diagnostics.
  - Split `legend-entry-key-index` and `legend-step-lookup` behind an opaque structured-identity `LegendEntryKeyIndex` (removing `legendIdentityKey`, `keysForLegendEntry`, barrel back-imports inside interaction modules, duplicate `isInteractiveStepsLegend`, hidden `runIds` WeakMap coupling in favor of `PlotDatum.runId`, and runtime `Object.freeze` / `frozenLists`).
  - Migrate `@ggts-sh/svelte` onto the shared compose and core legend modules, delete its four pure legend re-export shims and duplicated pure modules, render `<LegendTargets>` after `<CaptureSurface>` with zero `z-index` declarations (also removing `z-index` from status chrome), and place `<fieldset class="gg-legend-filters">` in normal document flow outside `.gg-plot-root` without fixed bottom-margin workarounds.

  Migration: <https://ggts.sh/guide/upgrading#opaque-legendentrykeyindex-and-shared-legend-modules>

- 59edc89: Fix static-versus-live SVG patching drift, add Trusted Types safety, SSR hydration adoption, and minimal-move focus-order raising in `@ggts-sh/core/svg-live`, migrate `@ggts-sh/react` onto those guarantees, and delete dead `RectsBatch` paint/glow fields and dormant Svelte per-mark `focusable` plumbing.

  - Reuse `letterboxGutterRects` in live plot patching, forward `paintMode`, `idScope`, and `clipPath` in boxed/repel glyph patching while toggling group `alpha` without discarding `<text>` DOM nodes, and skip redundant `pathData` formatting when tessellated segment positions are unchanged.
  - Replace raw `innerHTML` in live SVG patching and React SVG strata with Trusted-Types-safe `createElements`, add `LiveSvgOptions.adopt` for SSR hydration adoption, and add `applyBatchFocusMask` / `LiveSvgHandle.applyMasks` (plus optional `masks` on `update`) for `opacity` attributes, `data-gg-focused`, and minimal-move DOM focus-order raising.
  - Remove unused `fillPaint`, `strokePaint`, and `glow` fields from `RectsBatch`, `collectPaintResources`, and polar rect conversion; remove dormant per-mark `focusable` props (and scene `markLabel` forwarding) plus the stale capture-surface comment from Svelte.
  - Update React to adopt `opacity` attributes, `data-gg-focused`, minimal-move focus-order raising, SSR `<svg>` adoption, and client-side Trusted Types safety (omitting `dangerouslySetInnerHTML` on client mounts); update `labelStrata` to leave `aria-hidden="true"` strata untouched and update `<title>` on live SVG renames.

  Migration: <https://ggts.sh/guide/upgrading#live-svg-patching-api-and-rectsbatch-field-removal>

- f32f0d2: Extract shared pure SVG mark-attribute rules (`batchGlowFilter`, `batchKindClass`, `dashString`, `formatFocusOpacity`, plus re-exports of `collectPaintResources`, `escapeXML`, `labelBoxOrigin`, `paintDefsSvg`, `paintFill`, `paintStroke`, `paintsGlyphBoxes`, and `px`) into `@ggts-sh/core` and shared minimal-move DOM focus reordering (`reorderFocusItems`, `FocusReorderItem`) into `@ggts-sh/core/dom`.

  Wire `@ggts-sh/svelte` scene rendering onto those shared helpers (applying the pre-agreed bundle-cap fallback for #2304 because direct `patchBatchGroup` unification exceeded the `1_135_000` raw-byte scatter ceiling):

  - Emit namespaced within-mark gradient and glow `<defs>` via `paintDefsSvg` (synced without `innerHTML` under Trusted Types) and apply `url(#...)` paint and glow filter references in `SceneView` and `Batch`.
  - Format Svelte SVG numeric attributes with core `px()` (two decimals), round `alpha * interactionMuted` through `formatFocusOpacity` (keeping raw `0.997` emitted as `"1"`), omit redundant `<text font-size>` when `batch.sizes` is absent, restrict `fill-rule` to filled paths, and match core `escapeXML` escaping (including `>`).
  - Reuse `reorderFocusItems` in both `@ggts-sh/core/svg-live` and `@ggts-sh/svelte`.

  Migration: none — additive.

- 5bd4296: Require `lineagesOf` on `CandidateStore` and `RELEASED_CANDIDATE_STORE` (and `queryLineages` on `SemanticViewportPanel`), unify pre-build and post-build `CandidateStore.dispose()` state (`epoch: -1`, `size: 0`, empty `lineagesOf`), replace the `maxDistance: -Infinity` sentinel with `unboundedAutoX?: boolean` across normalization, core nearest lookup, Svelte, and React (including the re-exported `normalizeInteractionConfig` and `ResolvedInteractionConfig`), and remove `StaticQuadtree` from `@ggts-sh/core/dom` exports.

  Migration: <https://ggts.sh/guide/upgrading#candidatestore-contract-and-staticquadtree-move>

- 220f6e6: Export `cellToNumber`, `encodeKey`, `STAT_Y_COLUMNS`, and `STAT_COLOR_COLUMNS` from `@ggts-sh/spec` and re-export `STAT_Y_COLUMNS` and `STAT_COLOR_COLUMNS` from `@ggts-sh/core` (alongside existing `cellToNumber` and `encodeKey` re-exports), removing duplicate implementations across both packages. Own per-pass temporal parse and decision caches directly on `FieldEvidenceEntry`, tag `ChannelFieldUse` with explicit `layerIndex` (removing `unionFieldEvidence` and path-regex extraction), move `temporalGuideTypeMismatchError` into `structural-gate.ts`, and guard circular object references in `jsonDepth` and temporal evidence formatting.

  Migration: none — additive.

- 05b7ee8: Move legend titles, guide overrides, and forced-identity legend domain computation downstream of scale training into `PlotLook`. Expand `PlotLook` and `SplitPlot.look` to `{ labs, theme, guides }`, remove `LAYOUT_LABELS` from `splitPlotLook`, enforce strict replace semantics in `withLook`, resolve legend titles once (`guide.title ?? labs[aesthetic] ?? humanizedField`) onto both legends and `RenderModel.guidePlans`, and cache the last resolved `(themeSpec, ThemeTokens)` pair on a prepared plot run across resizes.

  Migration: none — additive (`PlotLook` and `SplitPlot.look` gain `guides`; experimental `splitPlotLook` now moves all `labs` into `look`, and `withLook` strictly replaces `labs`, `theme`, and `guides` instead of keeping omitted `guides` from the base spec).

- 7e3fd41: Move key-order-independent `ScaleState` equality helpers and latched one-time warning reporting into the scale-state module. `TrainResult` now includes required `hasLatchedWarning: boolean`, and `ColorScale` includes optional `hasLatchedWarning?: boolean`.

  In `prepareZoomPipeline`, avoid false re-prepares on pinned-mode and data-mode `palette-exhausted` runs, and cache clean post-warning runs so zoom resets #2 and later reuse them.

  Widen `prepareZoomPipeline` (and its returned `zoomed` callback argument) to accept `SpecInput | PortableSpec` and all `RunOptions` except `width`, `height`, `baselineDomains`, and `baselineScales`. The size function returned by both `preparePipeline` and `prepareZoomPipeline` now accepts optional per-call `measureText` and `canvasThreshold` overrides.

  Remove the unused experimental `trainZoomBaseline` export.

  Migration: <https://ggts.sh/guide/upgrading#replace-trainzoombaseline-with-preparezoompipeline>

### Patch Changes

- 1685fba: Extract `AUTO_MODE_CODE` and `AUTO_MODES` into a zero-dependency leaf module (`candidate-auto-mode.ts`), replace six wide internal Candidate Store context bags with `FilledSpanIndex`, `PointSpatialIndex`, and `ExtendedAabbIndex` (making `snappingFilledClasses` lazy), and remove dead `boxWidths`/`boxHeights` glyph AABB sizing. Migration: none — internal Candidate Store refactor.
- e25d6d6: Fix radial facet scale remapping so panels sharing one axis retain that axis's scale identity when the other axis differs, freeze shared facet tick arrays (`readonly Tick[]` on `AxisResult`), and consolidate facet axis sharing into one internal `FacetAxisSharing` module with downward-only dependencies. Remove internal shallow facet pass-through modules, the internal `layout/panels` re-export shim, and the untyped `ShareAxis` re-export from the layout facade.

  Migration: none — internal facet layout consolidation, radial scale-sharing fix, and immutable shared tick arrays.

- 4c3b8a6: Guard runtime `null` interaction inputs in `normalizeInteractionConfig` and `resolveInteractionScope`, and use `entry.fullLabel ?? entry.label` for Svelte legend-filter checkbox accessible names.
- 8995c3f: Replace the module-global shared-stat state and 2D density `WeakRef` surface cache with a run-scoped, bounded multi-slot `StatCache` behind an internal `FrameContext` seam. Split 2D density into pure surface computation and contour extraction, pass explicit stat parameters into cache keys instead of filtering hardcoded paint parameter names, and clone `Date` cells, `DataView` values, and cached inputs across multi-layer runs.

  Migration: none — internal refactor and cross-run cache leak fix; the exported `registerStatFrame` contract is unchanged.

- fe9f955: Unify scale-temporal validation rules behind a single polyfill-free, TypeBox-free module in `@ggts-sh/spec` (removing `validate-data-checks-temporal.ts` and `validate-data-checks-color-temporal.ts`), align core style-scale partial-invalid censored `temporalKind` checks and tier-2 validator parity across position, color, and numeric-style scales, avoid duplicating `scale-type-mismatch` on malformed temporal binned breaks, and pass resolved CLI `--data` named datasets into `lintSpec`.

  Migration: none — internal consolidation and validation/CLI parity fixes.

- 1f7a6c3: Publish the polyfill-free, TypeBox-free `@ggts-sh/spec/temporal-core` subpath owning fast-reject ISO/UTC parsing (`parseIsoUtc`), shared temporal constants and rules (`MONTH_DAY_REFERENCE_YEAR`, `UTC_TIMEZONE_ALIASES`, `isLeapYear`, `kindReducesFullValue`), timezone validity cache invalidation on `Temporal` implementation swaps, and single-pass lean column classification (`classifyLeanTemporalColumn`, `parseLeanTemporalColumn`). Remove `@ggts-sh/core`'s duplicate ISO epoch parser and consume `@ggts-sh/spec/temporal-core`.

  Migration: none — additive.

- 6b17c63: Unify table lean parsing, detached position parsing, lean color/style column parsing, and lean `inferFieldType` onto the shared `@ggts-sh/spec/temporal-core` single-pass classifier. Pure ISO, pure `Date`, and mixed `Date`/ISO columns now classify as temporal with exact clock precision, numeric strings and mixed invalid strings stay non-temporal, censored non-temporal lean color/style columns stay NaN, non-UTC timezones fail consistently without the runtime, and explicit non-auto parsers still fail without the full runtime.

  Also eliminate double coercion on detached non-temporal position arrays, stop `ColumnTable.parsed()` from mutating `#typeCache`, avoid discarded typed-array allocations in `inferFieldType`, increment `runtimeGeneration` on every distinct temporal runtime installation, remove unused `layerTables` from temporal preflight, and replace JSON-stringified preflight cache keys with canonical parser request keys.

  Migration: none — internal lean temporal unification, `ColumnTable` caching fix, runtime-generation invalidation fix, and preflight key cleanup.

- Updated dependencies [220f6e6]
- Updated dependencies [fe9f955]
- Updated dependencies [1f7a6c3]
  - @ggts-sh/spec@0.61.0

## 0.60.0

### Minor Changes

- 905c24f: A React scale component without dates, such as `<ScaleColorBrewer>`, no longer adds the Temporal polyfill. A chart with such a scale is about 46 KB smaller after gzip, and its date labels stay the same. `@ggts-sh/core` exports the new function `installTemporalWithoutPolyfill()`. A chart that sets a time zone other than UTC, for example with `<ScaleColorContinuous timezone="Europe/Berlin">`, can need one call to `installTemporal()`. An error about a time zone on a color, size, or alpha scale now names the time zone and the cause.

  Migration: <https://ggts.sh/guide/upgrading#time-zones-without-a-date-scale-component-in-react>

- 905c24f: The Svelte chart draws its axes, grid, strips, and legends with the SVG text renderer of `@ggts-sh/core`, and shares the interaction configuration and the diagnostics with the other packages. A Svelte chart is about 6 KB smaller after gzip, and an update of its data is about 5% faster. `@ggts-sh/core/svg-live` has a new function, `updateMarkup()`, that changes the elements of an SVG text in place. Positions of this chart furniture now have two decimals, as in `renderToSVGString()`. Each part of the furniture is in a `<g>` element without attributes, and in a circle legend key, the class `gg-legend-key` is now on the group around the circle.

  New exports: `sceneChromeSVG()` from `@ggts-sh/core` and `COMPOSITION_DIAGNOSTIC_CATALOG` from `@ggts-sh/compose`.

  Migration: <https://ggts.sh/guide/upgrading#selectors-for-axes-and-legends-in-svelte>

### Patch Changes

- 905c24f: The SVG text of `renderToSVGString()` and of the React chart escapes each value of a spec. Before, a spec from an untrusted source could add markup to the page through values such as `theme.ink`, a constant color, a shape in `scales.shape.range`, or a color of a gradient. Migration: none.
- 905c24f: Store the Crameri, ColorBrewer, and viridis-family color tables as packed text. Each chart that includes them is about 0.7 KB smaller after gzip. The colors do not change. Migration: none.
- Updated dependencies [905c24f]
- Updated dependencies [905c24f]
  - @ggts-sh/spec@0.60.0

## 0.59.2

### Patch Changes

- 2dbbb17: A binned color or fill scale collects the distinct values of its column without a text for each value. A bar chart with a binned fill over 100,000 rows renders in 26 ms instead of 65 ms in Node, and in 20 ms instead of 45 ms in Bun.
- a2b7ae5: `geom_contour` on scattered points no longer slows down with the square of the points: 5,000 points take 14 ms instead of 0.8 s in Node. The lines are the same.
- 822d154: When the focus changes on a canvas chart of points, only the points near the change are drawn, not all points of the layer. A hover over 30,000 points with an active legend entry paints in 10 ms instead of 21 ms in Firefox, in 14 ms instead of 20 ms in WebKit, and in 5.5 ms instead of 7 ms in Chromium.
- 7acf087: A chart that maps a date column to `color` or `fill` finds the time of each mark by a walk along the column, not with a text key for each row. A scatter chart with 100,000 different timestamps as colors takes 56 to 80 ms instead of 69 to 107 ms in Node, and 54 to 59 ms instead of 91 to 103 ms in Bun.
- ac6e244: Charts with facets by a number or a boolean, such as one panel for each year, draw faster: the rows are split into panels without a text for each row. With 100,000 rows, a histogram in 12 panels takes 10 ms instead of 22 ms in Node, and a grid of two number fields 14 ms instead of 36 ms.
- a13586a: Free facet panels with long category names are laid out up to three times faster: 24 panels with 30 names take 4 ms instead of 12 ms in Node. Charts with a month-day or time-of-day axis convert each column once for all layers.
- c5065d0: The first hover, key press, or selection on a chart prepares the marks faster. It takes about 26 ms instead of 40 ms for 10,000 error bars, 48 ms instead of 73 ms for a stacked area with 100,000 points, and 9 ms instead of 17 ms for a ribbon with 20,000 points (in Node).
- 2f647e6: A facet panel with free scales now finds an earlier panel with the same domain in a map. A chart with hundreds of panels that all have different domains does not take more time because panels can share an axis layout.
- 2508ef1: Charts whose group, color, fill, or category column has missing values draw faster. One missing value made the chart build a text for each row to find its group. With 100,000 rows, bars over a text column with missing values take 6 ms instead of 19 ms in Node, and box plots 12 ms instead of 24 ms. Groups by date and by columns with mixed types gain in the same way.
- 52901d4: The parser of local times keeps the UTC offsets of up to 8 time zones, not only of the last one. A chart with two time zones, or two charts with different zones on one page, no longer searches these offsets again for each column. For 2,000 rows over 10 years in two zones, a render takes 4 ms instead of 16 ms in Node.
- 9d87c64: An interactive chart finds the row keys of its marks without all facts of each mark. For 100,000 points this step takes about half the time (15 ms instead of 29 ms in Node, 17 ms instead of 35 ms in Bun), after the first render, new data, and each zoom step.
- 55cff43: The first hover does not index the axis values of all marks. Only the first group of marks that share an axis value does. On 100,000 points, the first hover takes about 70 ms instead of 110 ms in Node.
- 99013e0: The first hover builds only the search trees that the inspection mode reads. On a line with points (40,000 marks), the first hover takes about 23 ms instead of 32 ms in Bun, and 31 ms instead of 41 ms in Node.
- 233a828: A new title, axis title, or theme draws the chart again without new statistics and scales. With 100,000 rows, a box plot needs 0.7 ms for this step in Node (50 ms before). A new legend title and a chart from the `spec` prop still need a complete run.

  The function that `preparePipeline` returns in `@ggts-sh/core` takes these labels and the theme as a second argument.

- 20d7c4e: Default tooltips no longer print a "Click to pin" footer or a `· pin to inspect all` overflow suffix; overflow reads `+N more` and click/keyboard pinning still works. The experimental `shouldShowTooltipPinHint` and `TooltipPinHintInput` exports are removed from `@ggts-sh/core/interaction`, and the experimental `/lean` `Tooltip` component drops its now-unused `pin` and `tooltipBorder` props. Migration: none — internal default chrome cleanup (experimental surface).
- dc4d786: An update of boxed labels (`geom_label`) and of labels with leader lines keeps their SVG elements and writes only the values that differ. If a tenth of 2,000 labels moves, an update in React takes 7 ms instead of 41 ms in Chromium.
- 72b172d: Lines and other paths are laid out faster with `coordTransform()` and `coordRadial()`: each vertex is projected once, not four times. A line chart with 20,000 rows in 200 series on a `log10` axis takes 8 ms instead of 15 ms in Node, and 100,000 rows take 13 ms instead of 40 ms.
- 2f887a5: The index that finds the mark under the pointer is built in about half the time: 14 ms instead of 28 ms for 100,000 marks (in Node).
- 400dc93: Bars on `coordRadial()` are laid out faster: the outline of each bar is written directly into arrays of the final size. A chart with 365 bars in 5 colors takes 7.2 ms instead of 10.6 ms in Node.
- c2af424: A column with `position: "fill"` in a chart with `coordRadial` or `coordPolar` now reports its share of the stack on hover. Before, it reported the raw y value of its row.
- 379dcd2: A canvas chart of points, bars, or tiles draws only the region around the marks whose focus changed, not all its marks. With an active legend entry in Svelte, a hover over 10,000 points paints in 3 ms instead of 14 ms in Chromium, and in 6 ms instead of 27 ms in WebKit. The same applies to `muteSiblings` on canvas bars and tiles in both packages.
- 828b010: An SVG map with many holes updates faster: the live SVG compares the holes of a layer once, not again for each shape. With 2,000 shapes and 12,000 holes, the patch of the shapes takes 0.2 ms instead of 13 ms when only the colors change.
- d392132: An interactive chart without an `id` column uses the index of each row as its key. It no longer copies each complete row to find that index: for 10,000 rows with 30 fields, this step takes 2 ms instead of 30 ms in Node on the first render and for new data. In React, a parent render with inline `inspect` or `select` options also keeps these keys.
- edfafc6: Facet panels with free scales now share one axis layout with each earlier panel that has the same domain, not only with the panel before it. Radial facets with `expand: false`, `thetaLimits`, or `rLimits` share one layout too. With dates in a time zone, 100 free panels that repeat 5 domains render in 6 ms instead of 36 ms, and 100 radial panels in 5 ms instead of 55 ms.
- 4b2f444: A line, area, ribbon, or step layer draws faster when its rows are not in x order. A line of 100,000 rows took 36 ms before and takes 12 ms now in Bun. Loess and rolling summaries of such rows gain as much. The first key press or brush move on 100,000 marks took 30 ms before and takes 8 ms now.
- c4f42a2: Bars that count rows, `geomCount()`, summaries, violins, and hexagons group their rows faster: the statistics give each value a number and no longer make a text for each row. With 100,000 rows, `geomCount()` over 30,000 places takes 26 ms instead of 44 ms in Node, and hexagons take 12 ms instead of 17 ms.

  `geomCount()` also no longer joins two places when their x and y texts contain `|`, such as `"a|b"` with `"c"` and `"a"` with `"b|c"`.

- d0e18e0: The first selection or legend focus on a Svelte chart takes less than half of the time: 45 ms instead of 120 ms for 100,000 points.
- 8a18236: Date texts are converted to numbers faster in Chrome and Node. In Node, a line chart of 10,000 different timestamps takes about 10 ms instead of 19 ms, and one of 100,000 takes 80 ms instead of 156 ms.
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

- adeb08b: A brush over a filled area or ribbon finds its marks 4 to 5 times faster.
- 43eb669: With an `onselect` or `oninteraction` listener, a move of an interval brush takes about half the time. The selection reads only the source rows of the marks, and no other facts of them.

  Migration: none — internal performance work.

- aaf6731: Facets with free scales lay out equal number and time axes one time, as they already do for category axes. Time labels in a local time zone or language read only the date parts that they show.
- 2a1192e: Charts draw and update with less work, and the picture does not change. For an SVG line chart with 30,000 points, the script time falls from about 14 ms to 9 ms for the first drawing and from about 9 ms to 5 ms for an update. The core entries are 3 to 7% smaller after compression.

  A live SVG chart now keeps its axis, grid, and title elements when an update changes only their positions or text.

  Migration: none — internal performance work.

- d518898: Layers that map the same columns read the color values and derive the groups one time. A chart with 3 line layers over 100,000 rows takes 8 to 20% less time.
- 2a3b774: The first hover on a mark no longer lists the rows of every legend entry, unless the chart has a stepped legend. With 100,000 points and legend focus, the search for the mark takes about 95 ms instead of 170 ms.

  The experimental function `createLegendMarkPreview` now takes this list as a function, and calls it only if it needs the list.

- 5064b49: The first hover over a legend is faster. A layer now resolves the key of each source row one time for all of its legends, and reads a field one time for a legend that shows it with two aesthetics. The lists in the map that `buildLegendEntryKeyIndex` returns are no longer frozen; `keysForLegendEntry` and the legend events still give frozen lists.
- 283a583: Loess lines with a confidence band compute faster: a group of 300 rows takes about 20% less time at the default span and about 30% less at a span of 0.3. `reconcileKeys` no longer sorts the valid keys.
- 47d0d1c: A canvas chart draws opaque lines with more than 2,000 points in less time. For three lines with 10,000 points each, an update falls from about 26 ms to 18 ms. A few pixels at the edge of such a line can get a slightly different shade.

  Migration: none — internal performance work.

- 13b361b: The first hover with an x or y tooltip group no longer sorts all marks. A query collects only the marks that share the hovered value. `CandidateGroup.range.permutation` now holds only the marks of that group.
- 92fc6e4: Quantile lines and rolling medians compute faster. Quantile lines for 1,000 groups of 100 rows take about 0.4 s instead of 1.3 s, and a median over a window of 10,000 rows takes about half the time. If two or more quantile lines fit a group equally well, which happens with rounded data, the chart can now show another one of them.

  A quantile line whose slope is smaller than the smallest number no longer stops the page.

- 020c4aa: A radial bar chart, histogram, `unique` column, or box plot now reports the source rows and values of the bar under the pointer. Before, each bar after the first could report the rows of another bar, so the tooltip, the selection, and the legend focus were wrong. The first hover on such a chart is also faster: about 0.08 s instead of 1 s for 20,000 bars.
- 626502e: A legend hover no longer compares the keys of an entry with themselves. For an entry with 100,000 rows, each of these comparisons took about 16 ms.
- fdeed2c: Layers of 2-D density bands and lines over the same rows compute the density one time. A chart with both layers over 10,000 points takes about 22 ms instead of 36 ms in Bun, and 29 ms instead of 48 ms in Node.
- f1db1c6: The first hover on a faceted chart reads a layer that all panels repeat only one time. For a smooth line of 10,000 rows behind 25 panels, the first hover takes about 6 ms instead of 56 ms.
- 6ce54c4: Layers that need the same statistic compute it one time in each render, for example a white line under a colored `GeomSmooth`, or error bars with mean points. Two loess layers with 10 groups of 300 rows take 119 ms instead of 267 ms.
- 2d0c3c4: On a chart with a stepped color legend, the first hover finds the step of a mark from its own row. It no longer reads all rows. With 30,000 points, the first hover takes about half the time.

  `createLegendMarkPreview` in `@ggts-sh/core/interaction` takes the render model as an optional fourth argument.

- 3fa972a: A hover query examines only marks near the pointer in two more cases: in `x` or `y` mode when many marks share a position, for example all points of one category, and in `auto` or `xy` mode when `maxDistance` is larger than the chart.
- a6de5bf: A chart no longer paints a canvas again when a move between legend entries changes nothing on that canvas, for example a cloud of plain points behind lines that the legend names.
- 8eef409: A selection or a legend focus on lines, areas, and bars no longer computes a ring for each mark, because these marks never show one. For 100,000 line points with half of them selected, this step takes 6 ms instead of 26 ms in Node, and 14 ms instead of 62 ms in Bun.
- 2aa7d3a: The first zoom step takes about half the time, and a zoom reset shows the chart without a new run. Before, the first step computed the statistics and scales of the unzoomed chart again, and the reset did the same. In `svelte`, a chart with an active legend filter repeated this work for each zoom step.

  `prepareZoomPipeline(spec, options)` in `@ggts-sh/core` prepares an unzoomed plot and all zooms into it.

- Updated dependencies [aef4336]
- Updated dependencies [ee36e68]
- Updated dependencies [04089c8]
- Updated dependencies [5c876eb]
- Updated dependencies [f54af9f]
- Updated dependencies [47c5c09]
  - @ggts-sh/spec@0.59.1

## 0.59.0

### Patch Changes

- fcb0a9d: An update of an SVG chart keeps its text and label marks. Before, `react` and `mountSceneSvg` made all text elements again for each update, and the browser had to lay out each text again. Now text that did not change costs nothing, and text that moved or changed its style keeps its element. In Chromium, an update of 500 points next to 2,000 labels that stay the same takes 5 ms instead of 20 ms.

  Migration: none — the same SVG.

- 7520d11: Report equal and invalid row keys to `ondiagnostic` again when a new chart size shows rows that were hidden before, for example labels with `checkOverlap`. In 0.58.1, the chart gave no reason why a row with such a key has no interaction.

  When a new size shows other rows, the chart checks all its row keys again. It then repeats earlier reports, and an error of the key function arrives at the new size, as in 0.58.0. When a new size shows the same rows, the chart checks and reports nothing again, as in 0.58.1.

  `@ggts-sh/core/interaction` has a new function, `sameSourceRows`. It tells whether two sizes of one chart show the same rows. It replaces the option `keepPriorKeys` of `resolveSemanticKeysForPlot`, which is gone.

  Migration: none — internal change of an experimental function.

- 08aa95a: A new chart size keeps the row keys, masks, legend index, and interval rows of its marks. A chart with a selection, an emphasis, a stored interval, or a legend focus now takes about as long to resize as a chart without one. A shared controller also keeps its list of intervals until an interval changes, so a new selection or emphasis does not evaluate a stored interval again.
- ccbb3ee: Wrap vertical band axis labels for `guide.wrap` and `guide.mode: "wrap"`, including flipped categorical axes. Keep rotated y-axis titles inside the canvas when tick labels are hidden.
- Updated dependencies [808ee60]
- Updated dependencies [5d04b85]
- Updated dependencies [fc15ee6]
  - @ggts-sh/spec@0.59.0

## 0.58.1

### Patch Changes

- 1a795af: A brush over many marks is faster. Each move of the brush sorted all selected marks, and now reads them in an order that exists already. With 16,000 selected points, one rectangle query takes about 0.6 ms instead of 3 ms.

  Migration: none — internal performance improvement.

- 5fca2c6: The first hover on density curves, violins, smooth lines, quantile lines, and ECDFs is about twice as fast. The marks of a curve share most of their values, and the hover index now resolves these once for each layer and group instead of once for each vertex.

  Migration: none.

- 89a3bb9: Find the closest point of a line in a gap of the data without a scan of every mark. The default hover search has no limit along x, so on a line with 128,000 points each pointer move in a gap took 8 ms. It now takes 0.02 ms.

  Migration: none — internal performance improvement.

- cae57dd: Do not match a vertex without a position. `nearest()` on a filled shape with a `NaN` coordinate could return that vertex, with the distance `NaN`. Charts that the pipeline builds have no such vertices, so this concerns only scenes that you write by hand.

  Migration: none — bug fix.

- b9c9a11: Draw a loess smooth with its confidence band 5 to 7 times faster for groups of 150 to 300 rows. The exact statistic for the degrees of freedom computed a symmetric product twice and out of memory order. A chart with 20 groups of 300 rows took 782 ms, and now takes 124 ms. The results are equal to the last bit.

  Migration: none — internal performance improvement.

- a5a78d5: A chart that gets a new width or height is faster. The chart keeps its data, statistics, and scales, and repeats only the layout and the marks. In React, a histogram of 100,000 rows takes about 2 ms for each new width instead of 15 ms.

  `preparePipeline(spec, options)` in `@ggts-sh/core` does the work that does not depend on the size. It returns a function that builds the chart at one size, as `runPipeline` does. `trainZoomBaseline` no longer takes a width and a height.

  A chart that has too many colors now keeps the `palette-exhausted` warning in `model.warnings` after a new size.

  Migration: none — internal performance improvement.

- f2fcf9a: Draw correct lines with `geomQuantile` for groups of more than 150 rows when x is far from 0. With dates or timestamps, the line could have a completely wrong slope, and with years such as 2000 to 2010 it was visibly too steep. Other lines move by less than the eye can see: the fit now reaches the exact minimum, and was up to 0.4% above it.

  Migration: none.

- 6487b5e: `geomQuantile` fits groups of 9 to 150 rows faster. With one timestamp for each second, groups of 150 rows fit more than 10 times faster. For dates and timestamps, the fit also reaches a slightly better line in some groups.

  Migration: none.

- ac61776: An interactive chart that gets a new width or height is faster. A row keeps its key for all sizes of the chart, so the chart does not call the key function again. In Svelte, a chart without interaction reads no row keys. In React, a box plot of 100,000 rows with a tooltip takes about 1 ms for each new width instead of 64 ms.

  A chart reports equal or changed keys one time for its data, not again for each size. In React, this is now true for all reports to `ondiagnostic`. A Svelte chart without interaction does not report them, as in React.

  `resolveSemanticKeysForPlot` in `@ggts-sh/core/interaction` has a new option, `keepPriorKeys`, for another size of the same chart.

  Migration: none — internal performance improvement.

- 14ec109: Facets with free scales lay out equal category axes once instead of once for each panel. A chart with 25 panels and 50 categories builds about five times faster with `scales: "free"` or `scales: "free_y"`.

  Migration: none.

- 994009c: Legend hover, selections, and brushes are fast on curves that summarize many rows, such as density curves, fit lines, and violins. Each vertex searched the complete list of rows again. With four density curves over 16,000 rows, setting a selection takes about 4 ms in React instead of 0.7 s.

  Migration: none.

- af9b112: Keep default automatic inspection active between the points of sparse lines, areas, and ribbons. Exact point hits retain priority, and an explicit `inspect.maxDistance` still limits the search.

  Migration: none.

- 9232eb8: Keep contour and 2-D density lines intact when x or y values span less than 0.000001. Segment endpoints now use range-relative precision for ranges below 0.0001 while preserving existing precision for larger ranges.

  Migration: none.

- 07677a7: Change the zoom of a chart with half of the work. Each zoom step computed the complete unzoomed chart too, only to know the domains for a reset. That run now happens one time, and again when the data or a legend filter changes. For 100,000 points a later zoom step computes in about 21 ms instead of 38 ms.

  Migration: none — internal performance improvement.

- Updated dependencies [7179843]
- Updated dependencies [bb47b47]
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

- e685aeb: Make the first hover faster on charts that combine a layer such as points with a statistic layer such as a fit line.
- 04008f3: Draw contour lines and 2-D density lines faster. A contour line that crosses zero no longer breaks into two lines because of a rounding difference.
- 87d7485: Make density curves and violins faster. A chart with 5 groups of 1,000 rows is about 4 times faster, and a chart with one group of 50,000 rows about 2 times. The density values are equal to the earlier ones within 1e-12 of the peak.
- a8f8574: Make hover faster on charts with many marks. The search now examines only the marks and vertices near the pointer in three more cases: stacked areas whose groups have different x values, ribbons and shapes in `x`, `y`, and `xy` mode, and paths, curves, and networks in the default mode. The result of each query is the same.

  Migration: none.

- 1844874: Make hover in `x` and `y` mode faster when a chart has marks without a value on that axis, such as reference lines, rectangles, and error bars. The search no longer lists these marks, because they can never match. The result of each query is the same.

  Migration: none.

- 6f0e7da: Make hover faster on line charts, and in `x`, `y`, and `xy` mode on all charts. The search no longer sorts the marks near the pointer before it compares them. The result of each query is the same.

  Migration: none.

- ac2a97a: Check large layers of unclipped labels for overlap in a time that does not depend on how the labels are arranged.
- e297945: Make the first hover on a chart 1.2 to 1.7 times faster. The sorted orders of all marks for keyboard moves are now built at the first use, not at the first hover. The same applies to charts with `key` or `identity`, which read the marks for each new model.

  Migration: none.

- 0814ae0: Update charts with row keys (`identity` or `key`) faster when the pointer is not on the chart. The index for pointer queries is now built at the first pointer query, not when the keys are read.
- 3ca6343: Build the index of data keys for the legend faster. This index is made at the first hover, focus, or filter of a legend entry, and again when the data changes while an entry is active.
- 2c9681c: Make the first hover on a chart with one mark for each data row faster. The store that links marks to data rows now writes one map entry for each row, not three entries and a text.

  Migration: none.

- 6771692: Calculate jitter, tiles on numeric axes, Q-Q plots, and median summaries faster for large data. The results do not change.
- 0dde032: Make legend focus, stored emphasis, and stored selection faster on charts with many points. In Svelte, the overlay no longer makes DOM nodes for points that show no ring, and the list of focused keys is no longer a reactive proxy.
- 75fb0ce: Remove duplicate rows with `stat: "unique"` faster. Two different rows whose text contains a unit separator character are no longer treated as equal.
- 7639675: Make hover faster on charts with more than 4,096 marks when the pointer is near a group of marks but not on it. The search now widens its radius in steps, so it reads only the marks near the closest one. The result of each query is the same.

  Migration: none.

- Updated dependencies [4bdee62]
- Updated dependencies [1c20bbb]
  - @ggts-sh/spec@0.58.0

## 0.57.0

### Minor Changes

- b4f1563: Keep the tooltip visible and steady while the pointer moves.

  - Bars, columns, and histograms now have contiguous hit areas. Each area crosses the full panel and ends at the midpoint of the gap to the next bar, so the tooltip passes from bar to bar without a flicker. The space above a short bar shows its tooltip too. Bars in a radial coordinate are not changed.
  - The tooltip card follows the pointer. Before, it stayed at the mark and jumped when the next mark was at a different height. For the keyboard and touch it stays beside the mark.
  - Only the viewport limits the card. Before, the chart did, and the card changed side in the middle of the chart. The card is now in the browser top layer, so it can extend past a small chart and past a container with `overflow: hidden`.
  - A second tap on the same mark closes a tooltip that a tap pinned.

  Migration: <https://ggts.sh/guide/upgrading#the-tooltip-follows-the-pointer>

### Patch Changes

- 68b758e: Make the first hover of a statistic layer faster in Safari. The lists of source rows behind smooth, density, histogram, and similar marks were frozen, and the JavaScript engine of Safari needs a long time to freeze and to read a frozen list. The lists are the same, but they are not frozen now.

  Migration: none for code that follows the types. `lineage.keys()` returns a `readonly` array; do not change it.

- 84bfacb: Find the mark under the pointer faster. Hover queries now skip marks that cannot match: map shapes and tiles away from the pointer, and long lines whose bounding box crosses the search radius. A chart with a filled band searches a narrow radius first, as other charts do. The results are unchanged.

  Migration: none — internal performance optimization; no public API changes.

- Updated dependencies [edf32c3]
- Updated dependencies [25367a1]
  - @ggts-sh/spec@0.57.0

## 0.56.1

### Patch Changes

- c0135d2: Compute two-dimensional density contours about three times faster. The kernel now computes the x part and the y part of each sample once for each grid line, instead of the x part again for every grid cell. The surface is unchanged bit for bit.

  Migration: none — internal performance optimization; no public API changes.

- 8e1c54c: Compute the statistic of a layer once when several facet panels show the same rows of that layer, instead of once for each panel. A trend line or a grey background that repeats in every panel renders faster.

  Migration: none — internal performance optimization; no public API changes.

- 7736fa0: Lay out facet panels that share both position scales and a cell size once, instead of once for each panel. Faceted plots with fixed scales and a category or date axis render faster as the number of panels grows.

  Migration: none — internal performance optimization; no public API changes.

- 17c9a70: Read the source rows of a statistic mark once when the legend key index is built, instead of once for each vertex of the mark. A filled 2-D density plot with a binned fill scale and an interactive legend updates faster.

  Migration: none — internal performance optimization; no public API changes.

- f935780: Keep the source rows of `count` and `summary` marks on a `log10` or `sqrt` x scale. Marks whose x value does not survive the transform round trip had no source rows in inspection, selection, and legend focus, and each one scanned its whole group on the first hover.

  Migration: none — bug fix; no public API changes.

- Updated dependencies [b2d964b]
- Updated dependencies [11df3c4]
  - @ggts-sh/spec@0.56.1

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

- cf6c7a4: Cache emitted SVG chrome markup during live updates so unchanged grids, axes, titles, strips, and legends keep their DOM nodes instead of being reparsed and replaced.

  Migration: none — internal performance optimization; no public API changes.

- 1be4615: Reuse runtime filter row membership for layers sharing a stable source and identical clauses. Each layer still materializes its own filtered subset, and dataset binding invalidates reuse so caller mutations retain their existing behavior.

  Migration: none — internal performance optimization; no public API changes.

- Updated dependencies [96f56b2]
- Updated dependencies [0658348]
- Updated dependencies [fd04907]
- Updated dependencies [a5ab37d]
- Updated dependencies [8ef45de]
- Updated dependencies [4ce8ffd]
  - @ggts-sh/spec@0.56.0

## 0.55.0

### Minor Changes

- b97a717: Add `focus` and `filter` host interactions to `<GuideColorsteps>` in Svelte and React (#2097). Binned colorsteps preview and commit emphasis for rows in the selected bin, highlight the containing bin on mark hover without requiring `<Inspect>`, support keyboard and linked-controller interaction, and filter rows by serializable numeric bin ranges. Automatically trained bins stay stable as filters change the visible rows, and `GeomBin2d` supports emphasis and filtering by post-stat `count`. Continuous colorbar ramps remain static and retain `INTERACTION_LEGEND_DISCRETE_ONLY` for both focus and filter.

  Migration: none — additive; the guide props are optional. `LegendFilterClause` now optionally carries `bins` for colorsteps and `source: "stat"` for aggregate fields; discrete clauses continue to carry only `values`.

### Patch Changes

- @ggts-sh/spec@0.55.0

## 0.54.0

### Minor Changes

- bcb0985: Add client-side `exportSvg()` and `exportPng()` instance methods to `<GGPlot>` in both adapters. Exports re-render at optional dimensions, resolve host theme variables, omit interaction chrome and `data-export-exclude` elements, and rasterize PNGs at a configurable scale (default `2`).

  Migration: none — additive client export APIs; existing plots require no changes.

- acd24d2: Add `halo`, `haloWidth`, and `haloColor` to text, label, and sf-text layers (#2094). Halos use SVG `paint-order="stroke"` with rounded joins; the default 3px stroke follows `theme.panel`, then `theme.paper`, then white for transparent themes. Portable specs, fluent builders, Svelte, and React all forward the same settings.

  Migration: none — additive; halos remain off by default.

### Patch Changes

- 76a2d13: Thin high-cardinality band axes as one unit: when automatic label layout hides a category's label, omit its grid line, tick group, and standalone SVG `<title>` too. Retained ticks keep their complete label in `<title>` for assistive technology, and the semantic guide plan still contains every category. Explicit label-only modes keep their grid and tick chrome. Axis DOM now scales with the labels that fit the panel rather than the number of categories.
- 6a141aa: Reuse facet row membership and global source-row preparation for layers that share the same unfiltered table. Each layer still materializes its own panel subset, so custom geometries cannot expose frame mutations to sibling layers.

  Migration: none — internal performance optimization; no public API changes.

- Updated dependencies [acd24d2]
- Updated dependencies [5fa8d01]
  - @ggts-sh/spec@0.54.0

## 0.53.0

### Minor Changes

- 0c77ce9: Add x/y crosshair axis readouts and crosshair-only inspection (#2086). `mode="xy"` now paints both axis readouts at the crosshair edges, and every `PlotInspectionChange` carries `axisLabels` (`{ x, y }`), the focus position formatted by the trained axis formatters. A new `crosshair` option on `<Inspect>` / `InspectOptions` (`"x" | "y" | "xy" | "none"`, default follows `mode`) picks the painted guides independently of hit resolution: `crosshair="xy"` with `mode="x"` locks pointer hits to the x axis while painting both guides and readouts. A new `tooltip` option (default `true`) mounts no tooltip card when `false`, so crosshair-only inspection needs no CSS override; pinning, keyboard traversal, and `oninspect` are unchanged.

  Migration: none — additive; both new options are optional and `axisLabels` only adds a field to inspection events.

### Patch Changes

- a3e9c71: Fix hovering a `segment` mark so it no longer paints a hollow `gg-hover-ring` at the geometric midpoint of the stem, where no data vertex exists (#2085). `hoverChromeForKind("segments")` now returns `"none"`, matching `presentationChromeForKind("segments")`, so lollipop, dumbbell, and milestone-stem layers draw no hover chrome, like rects and other region marks, instead of a floating point ring. The function now derives its result from `presentationChromeForKind` so the hover and selection chrome mappings cannot drift apart again; open path strokes and a missing kind keep their ring.

  Migration: none.

- @ggts-sh/spec@0.53.0

## 0.52.0

### Minor Changes

- 15dc773: Remove the built-in tool rail (`.gg-tool-rail` / `.gg-plot-controls`) and inline bounds editor (`.gg-bounds-editor`) from `<GGPlot>`, along with the `@ggts-sh/core/interaction` exports `shouldShowToolRail`, `ShowToolRailInput`, `boundsEditorInputForScale`, `BoundsEditorInput`, `BoundsEditorInputForScaleOptions`, `formatBoundsDraft`, `validateBoundsDraft`, `BoundsDraft`, `BoundsDraftErrors`, `BoundsDraftValidation`, `BoundsAxis`, `BoundsAction`, `BoundsInputSource`, and `PreciseBoundsApplyEvent`.

  Direct gestures now compose without built-in mode switching: hover inspection stays active alongside point selection, interval selection, and brush zoom; `select` and `zoom` activate their primary gesture by default; and `Delete`/`Backspace` clears the active selection when point or interval selection mode is active. Bind the controlled `tool` prop (`"inspect" | "point" | "select-area" | "zoom-area"`) from your own UI when combining conflicting drag gestures such as interval selection and brush zoom.

  Migration: <https://ggts.sh/guide/upgrading#removed-the-built-in-tool-rail>

### Patch Changes

- @ggts-sh/spec@0.52.0

## 0.51.2

### Patch Changes

- 9913ddf: Fix constant `alpha` on point layers so overlapping points accumulate opacity instead of flattening to one alpha layer (#2072). SVG renderers (static, live-patched, and Svelte `<Batch>`) now apply constant point alpha via inherited `fill-opacity` and `stroke-opacity` on `<g class="gg-batch gg-points">` rather than isolating group `opacity`, and Canvas now fills translucent point marks individually instead of merging them into a single path fill or opaque scratch bitmap.

  Migration: none.

- @ggts-sh/spec@0.51.2

## 0.51.1

### Patch Changes

- @ggts-sh/spec@0.51.1

## 0.51.0

### Minor Changes

- a318ec0: Prevent horizontal discrete legend label-to-swatch collisions on non-Helvetica fonts and Unicode symbol labels: add `GuideThemeSpec.itemGap` (default `>= 16px` and `>= 2.5 * keyGap`) for horizontal inter-item spacing, apply a conservative font-family width profile in `MetricsTableMeasurer` when `theme.fontFamily` is not Helvetica, Arial, or Roboto Condensed, and set `1.0 em` advances for Unicode Geometric Shapes (`U+25A0`–`U+25FF`) and unmapped non-ASCII symbols in `FONT_METRICS`.

  Migration: none — additive.

### Patch Changes

- 0ce332d: Merge discrete color/fill and shape/linetype legends across multi-layer line+point and segment+point charts and across mixed ordinal/manual scale families, inherit unset primary paint guide position/direction/title onto matching secondary guides, and render composite line+point legend keys.
- Updated dependencies [a318ec0]
- Updated dependencies [1c1363d]
  - @ggts-sh/spec@0.51.0

## 0.50.0

### Minor Changes

- 138f3b5: Add dedicated `stripFill` and `stripText` theme tokens, add the `suppressed-mapped-guide` spec-lint advisory and `strip-contrast-low` pipeline warning, fix built-in facet strip contrast across built-in themes (`clean`, `linedraw`, `wsj`, `solarized`, `solarizeddark`, `solarized_2`, `solarized_2dark`, `hcdark`, `economist_white`), and tighten `labs.title` and `labs.subtitle` guidance in `@ggts-sh/skill`.

  Migration: none — additive.

### Patch Changes

- Updated dependencies [138f3b5]
  - @ggts-sh/spec@0.50.0

## 0.49.1

### Patch Changes

- 24a6c5f: Speed up color and fill legend preparation by aggregating mark styles once per layer.
- e361bd6: Speed up transient tooltips for charts with large inspection groups.
- f9ae757: Apply direct rectangle inspection and semantic emphasis in one interaction mask build.
- a1fa157: Speed up x-axis snapping on dense filled area and ribbon charts.
- 25a27d2: Skip cells that cannot cross a contour level while bounding the index memory.
- 547c8cb: Speed up summary-bin and bindot charts with many groups and empty bins by indexing occupied bins.
- 1464895: Speed up overlap checks for large unclipped label rows and crossings with distant outliers.
- b170e2d: Compute only the theoretical endpoints needed by a Q–Q reference line.
- 27a52e5: Avoid duplicate panel-table copies when resolving facet layout.
- 672606d: Retain one source row per group when selecting the first or last observation.
- b0c75f9: Reuse Gaussian y factors within each row of a 2D density grid.
- 43ff6f0: Reuse the sequential color lookup table when the normalized ramp stops match.
- c8f69da: Reuse frozen domain snapshots across fixed facets to reduce repeated copying.
- fdda805: Skip scanning numeric extent evidence when both bounds of a continuous scale are supplied.
- 7cdbda8: Speed up dense categorical axes by skipping label measurements for layouts that cannot fit.
- 1c607e1: Speed up sequential, binned, and identity color scales by skipping unused source catalogs.
- 9a4b700: Skip unused x-range scans on charts without analytic function layers.
- 206f6a7: Skip default spacing calculations for tiles with mapped or explicit dimensions.
- 2f5df4f: Store occupied counts for fine 2D bin grids when empty cells are dropped.
- d23df7f: Build contiguous global row IDs for unfiltered layers with one registry lookup. Filtered layers and incomplete ranges retain per-row mapping.
- Updated dependencies [f6bd3b0]
- Updated dependencies [554ce46]
- Updated dependencies [d3ea488]
- Updated dependencies [2dd797c]
- Updated dependencies [6f06e9c]
- Updated dependencies [aace929]
  - @ggts-sh/spec@0.49.1

## 0.49.0

### Minor Changes

- eceb215: Add the `facet-grid-too-tall` pipeline warning when a multi-row facet grid exceeds 1200 px in height. The warning reports the rendered grid height, row count, and bottom x-axis title `y` coordinate, and is not suppressed by `theme.panelAspect: "free"` or constrained coordinates while retaining degenerate viewport and placement guards.

  Migration: none — additive.

- 4cdc6ee: Add the `missing-axis-title` spec-lint advisory when a mapped positional channel (`x` or `y`) has an absent or blank `labs` title, and export `humanizeFieldTitle` and `spaceFieldName` from `@ggts-sh/spec` (re-exported by `@ggts-sh/core`).

  Migration: none — additive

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

- 0778dba: A hex layer no longer writes path vertices outside the panel. A cell at the edge of the data now ends at the panel edge on its original outline, so the drawn shape does not change. A cell that lies fully outside the panel writes no path. Panels that do not clip, and polar panels, keep their paths as before.
- 4c48a38: A stacked area under a pinned y domain that excludes 0 no longer writes path vertices outside the panel. The same holds for density areas and smooth confidence bands. Where an edge leaves the panel, the path now ends at the panel edge on the original line, so the drawn shape does not change. Panels that do not clip, such as polar panels by default, keep their paths as before.
- d4b3d6e: A violin with `trim: false` under a pinned y domain no longer writes path vertices outside the panel. Where the outline leaves the panel, the path now ends at the panel edge on the original line, so the drawn shape does not change. Panels that do not clip keep their paths as before.
- 0e6ec1b: Candidates for bars, count points and boxplots now report the right data after a scale `domain` leaves out categories. Before, the first categories of the data appeared in place of the kept ones, so `x` and `y` values (and `position: "fill"` shares) belonged to the wrong bar. A domain that drops only the last categories was not affected.
- 295bcb9: Candidates for `geomErrorbar`, `geomLinerange`, `geomPointrange` and `geomCrossbar` with a computed stat now report the right data after a scale `domain` leaves out categories. Before, the first categories of the data appeared in place of the kept ones, so `x` and `y` values belonged to the wrong mark. A domain that drops only the last categories was not affected.
- d6a3020: A click on an entry of the second legend now presses that entry in the React host when two legends have entries with the same rows. The React host used to press the matching entry of the first legend. When emphasis keys from a controller match two entries, the React host now presses none, as the Svelte host does.
- @ggts-sh/spec@0.48.2

## 0.48.1

### Patch Changes

- ce6e8d4: Stop walking every source row on each hover of a stat mark. Smooth and density lines have many vertices that share one list of source rows, and each pointer move walked that list again. At 100k rows, a hover along a smooth line now takes under 1 ms, from about 58 ms in React and 24 ms in Svelte. In React, a selection change on such a line takes about 4 ms, from about 1.5 s, because the hook no longer walks the rows once per vertex. Inspection results do not change. Snapshots of the same line now share one frozen `sourceKeys` array, so compare its contents and not its identity. `@ggts-sh/core/interaction` adds the experimental `createSourceKeysCache`, and `materializeInspection` takes an optional cache as a last argument.
- 1895671: Search fewer candidates in `nearest` on each pointer move. Auto mode, the default for hover, no longer scans candidates that cannot match along an axis, and a search tries a narrow radius before the full radius. A 128,000-point scatter goes from about 5 ms to about 0.02 ms per move, a 4,000-point scatter from about 0.1 ms to about 0.003 ms, and a 128,000-point line from about 5 ms to about 0.3 ms. Results for a finite pointer position do not change, including ties. Filled areas take the same time as before. If the narrow search settles nothing, the full search runs as well, so a chart with many candidates in one column can take up to twice as long on some moves. Charts that mix points with lines or segments build their hover index up to about 17% slower, and keep about 5 to 8 MB more at 128,000 candidates.
- 1789dd4: Quantile fits no longer evaluate every pairwise slope at up to 150 rows per group. Because the loss is convex in the slope, the fit now skips slopes that cannot win. A chart with 20 groups of 150 rows now runs the pipeline in about 54 ms, not 695 ms, and 50 groups take about 132 ms, not 1.8 s.

  Fitted lines do not change, including which line wins when the best fit is not unique. Data where no slope can be skipped, such as `x` packed into a tiny span far from zero, takes up to about 6% longer.

- d4d2d3e: Fit `stat: "quantile"` without sorting the residuals for every candidate slope. Each
  slope now uses a selection in one reused buffer, and the slope search skips repeated
  work. Three quantiles over 150 rows go from about 400 ms to about 30 ms, and over
  20,000 rows from about 2 s to about 40 ms. The fitted lines do not change, apart
  from the sign of a zero intercept.
- 2c682e8: Compute `stat: "summary_rolling"` with a sliding window instead of sorting every
  window. `mean`, `sum`, `min` and `max` now take O(n) after the group sort, and
  `median` moves rows in one sorted array. A 100k-row line with a 1440-row window
  goes from about 10 s to tens of milliseconds. Output rows and order do not change.
  Values do not change, with three exceptions: floating-point rounding in `mean` and
  `sum`, overflow in `mean` and `sum` for values near the limit of a double, and the
  sign of a zero median when a window mixes 0 and -0.
- fd27a43: The stacked band warning no longer scans its group names once per hidden band. A stack with one fill level per row and 8,000 levels now runs the pipeline in about 12 ms, not 52 ms, and 64,000 levels take about 120 ms, not 2.5 s. A stack with up to 1,000 fill levels shows no visible change. The warning text does not change.
- e217bb4: Stacked and filled `geomCol` layers no longer run a linear search per candidate when a scale `domain` drops some of their rects. The search made the candidate store build in O(rects × rows). It now builds one lookup per layer, only for a layer with a drop. That lookup costs about 25 bytes per row while the layer's frame is alive.

  Candidate values do not change. Up to about 4,000 rows the time does not change. Under node, the first read of all candidates goes from 43 ms to 16 ms at 16,000 rows, from 492 ms to 85 ms at 64,000 rows, and from 1.8 s to 195 ms at 128,000 rows, when the domain leaves out the first category.

- 0723e4a: Check text and label overlap against kept labels in bands instead of comparing every pair. The check runs on each `geomText` and `geomLabel` batch, so large label layers paid for it even when the only result was a warning. In a scatter of labels inside the panel, 8,000 labels go from about 140 ms to about 2 ms, and 32,000 labels from about 2.3 s to about 8 ms. With clipping off, labels spread far outside the panel can still crowd one band, for example one long row with far outliers. Those layouts still cost about as much as comparing every pair, and the worst one found runs about 2.4 times slower (8,000 labels: 80 ms against 33 ms). The warning count and the labels that `checkOverlap` removes do not change.
- @ggts-sh/spec@0.48.1

## 0.48.0

### Minor Changes

- c271088: `renderToSVGString` and `mountSceneSvg` accept `idPrefix`, so several charts can share one HTML document without stealing each other's clip paths.

  SVG ids are document-scoped. Every render emitted `gg-clip-<panel>`, `gg-strip-clip-<panel>`, `gg-paint-*` and `gg-ramp-*`, so inlining two charts in one page made the second chart's `url(#gg-clip-0)` resolve to the first chart's panel rect: marks below that height vanished with no error or warning (a report, a slide deck, a print-to-PDF page).

  `idPrefix` namespaces every id and every `url(#…)` reference a render emits. Use a distinct value per chart:

  ```ts
  const a = renderToSVGString(spec, {
    width: 400,
    height: 150,
    idPrefix: "chart-a",
  });
  const b = renderToSVGString(spec, {
    width: 400,
    height: 400,
    idPrefix: "chart-b",
  });
  document.body.innerHTML = a + b;
  ```

  `mountSceneSvg` takes the same option and keeps patched references in sync. Omitted, ids stay `gg-*` and output stays byte-identical, so existing goldens and single-chart pages are unchanged.

  Migration: none — additive

### Patch Changes

- 0747ef9: Clip `col`/`bar` rect geometry to the panel. Bar edges are synthesized from a zero baseline, so an author-pinned y domain that excludes 0 projected that baseline far outside the panel: one stacked segment drew taller than the panel and the rest collapsed to 0 px (#1897). Rect bounds now clamp to the panel's data rect, which is exact for axis-aligned rects and matches panel clipping.

  Migration: none — internal.

- 3a31b29: The full build no longer converts a non-temporal column twice. `ColumnTable.parsed()` re-ran `cellsToNumeric` on nominal columns after date inference (an ISO probe and `Number()` on every cell), and `fieldType()` then rescanned the raw column, so groups of label strings cost about twice what the lean build pays. Nominal `auto` columns now take the lean shape split in a single pass: pure number columns copy values, pure non-ISO label columns get an all-invalid semantic view, and mixed or numeric-text columns keep the full coercion.

  The temporal decision (parser key, evidence, non-null count, status) is unchanged. The parsed view and the field type now match the lean build exactly, which also settles the `Infinity`-shaped label cells the full build used to coerce.

  `ColumnTable.parsed()` plus `fieldType()` on 10k label strings: about 115 us to 50 us. On 10k numbers: about 40 us to 23 us.

- Updated dependencies [4da628c]
  - @ggts-sh/spec@0.48.0

## 0.47.0

### Minor Changes

- 00e1f32: Renders now warn with `stack-band-hidden` when a stacked area, col, or bar layer has groups whose bands never reach 2 px of thickness at the rendered size, naming the hidden groups as their rendered fill-legend keys. The warning only fires when a discrete fill legend is actually drawn. It suggests merging small groups into "Other", faceting by group with free y scales, `position: "fill"` to compare shares, or one line per group on a log y scale. Plain, flipped, and fixed-aspect Cartesian coordinates are measured exactly. Coordinate transforms are measured when their y projection is identity with no viewport limits; radial, sf, limited, and nonlinear-y transforms are excluded.

  Migration: none — additive.

### Patch Changes

- Updated dependencies [00e1f32]
  - @ggts-sh/spec@0.47.0

## 0.46.0

### Minor Changes

- d13aa0b: Remove the `magma` sequential scheme (#1861). Its ramp was a near-duplicate of `inferno`, so `inferno` is retained unchanged as the replacement and no alias is registered.

  `magma` is gone from `SEQUENTIAL_SCHEME_NAMES`, the scheme enums, and the viridis-family `option` lists. Specs or helpers that still name it fail validation.

  Replace `scheme: "magma"` / `option: "magma"` with `inferno` in color and fill scales, including ordinal sampling and the `scaleColorViridis*()` / `scaleFillViridis*()` constructors.

  Migration: <https://ggts.sh/guide/upgrading#removed-the-magma-sequential-scheme>

### Patch Changes

- Updated dependencies [d13aa0b]
  - @ggts-sh/spec@0.46.0

## 0.45.0

### Minor Changes

- 5d793ac: Legend titles can now sit on any side of a legend, and short or wide plots report panel proportion problems without failing the render.

  Legend guides gain `titlePosition` with `"top" | "bottom" | "left" | "right"`. `left` and `right` put a horizontal legend title on the key row, removing the separate title band; `top` retains the previous arrangement. `ThemeSpec` gains `legendTitlePosition` for the plot-wide default, resolved adaptively per legend when omitted.

  Renders now warn with `panel-aspect-extreme` when a panel exceeds 4:1 or falls under 0.25:1, and with `panel-height-share-low` when the panel receives under half the plot height. The warnings are non-blocking. `ThemeSpec.panelAspect: "free"` silences them for intentional strips. Fixed, sf, and radial coordinates are excluded.

  Bottom-legend spacing is compact on short plots, so the panel keeps more of the available height. The improvement is density-dependent; there is no fixed target share.

  To restore the previous title-above-keys arrangement, set `titlePosition: "top"` on a legend guide or `legendTitlePosition: "top"` on the theme.

  Migration: none — additive options; existing specifications remain valid.

- e5a62ce: Warn when text or label marks overlap within the same layer and panel (#1881).

  `text` and `label` layers now measure rendered text boxes after layout and emit
  `text-label-overlap` naming the layer and panel indices and the number of
  unique overlapping marks. `params.checkOverlap` is opt-in (default `false`):
  set it to `true` to greedily keep labels in draw order and drop later labels
  that collide with an earlier retained label, which keeps the warning silent.
  No repulsion or nudging is added, and the SF label variants are unchanged.

  Migration: none — additive

### Patch Changes

- Updated dependencies [ede3ce2]
- Updated dependencies [5d793ac]
- Updated dependencies [e5a62ce]
  - @ggts-sh/spec@0.45.0

## 0.44.0

### Minor Changes

- 0042a00: Add three ggplot2 parity features for grouped charts (#1825):

  - `facet.space` (`"fixed"`, `"free"`, `"free_x"`, `"free_y"`) on the grid form sizes each column or row by the length of its scale, as in `facet_grid(space = ...)`. `<FacetGrid space>` passes it through. `space` on the wrap form fails with `facet-space-without-grid`.
  - `rule`, `hline`, and `vline` take a constant `params.linetype`, as in `geom_hline(linetype = "dashed")`. A constant `aes.linetype` still wins.
  - Position-scale `labels` accepts an array of strings that names each explicit break in order. A length mismatch, or an array without explicit `breaks`, fails with `scale-labels-breaks-length`.

  Migration: none — additive

- 1ce2b48: Add `@ggts-sh/svelte/lean` and `@ggts-sh/react/lean`. These entries export the same API as the default entries but do not call `registerBasic()` on import. Apps register only the geoms and scale kinds their charts use. A point and line Svelte chart drops from 231.5 KB to 205.7 KB gzip; a React scatter drops from 187.4 KB to 157.7 KB. Both entries and the default entries now re-export the per-family register functions (`registerBasicPoints`, `registerOrdinalColor`, `registerDefaultOrdinalColor`, …), and `@ggts-sh/core` exports `registerDefaultOrdinalColor` from its main entry. Migration: none — additive. The default entries keep their behavior.

### Patch Changes

- 50ffc5e: Internal refactor: one copy each of the temporal value parsers, canvas glow and paint helpers, the unique-value helper, and the hex color normalizer. Migration: none — internal.
- Updated dependencies [0042a00]
- Updated dependencies [f413d5f]
- Updated dependencies [50ffc5e]
  - @ggts-sh/spec@0.44.0

## 0.43.2

### Patch Changes

- ca0841c: Suppress non-informative constant identity and single-entry manual paint fields from default Inspect tooltip rows and exclude identity paint from axis-group series labels while retaining full fields on public inspection snapshots (#1844).
- 18412d6: Vertical band axes now use the measured label planner. Crowded category labels thin only at high cardinality with a `band-label-overlap` diagnostic; fewer categories stay labeled and report overlap. Authors can keep every label with `scales.*.guide.mode: "single"` or `collision: "preserve"`.
- @ggts-sh/spec@0.43.2

## 0.43.1

### Patch Changes

- 866a052: Keep lazy axis-group indexing and member selection behind one internal query boundary. Preserve seed retention, panel isolation, rank ordering, and flipped-axis behavior.

  Migration: none — the public CandidateStore API is unchanged.

- 3e1cf25: Match Svelte default inspect tooltip chrome, solid crosshair guides with axis values, and in-legend focus targets. Share theme, guide, tooltip, and legend layout policies through core. Resume transient inspection immediately when unpinning with the pointer.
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

### Patch Changes

- @ggsvelte/spec@0.42.0

## 0.41.0

### Minor Changes

- 4edbf48: New `@ggsvelte/core/svg-live` entry: `mountSceneSvg(root, scene)` mounts a computed scene as live, patchable SVG. `update(nextScene)` diffs the scene against the mounted one and patches attributes positionally in place — same-skeleton data updates no longer re-render the string and swap the DOM subtree; any structural change (signature mismatch) falls back to a full remount, so output is always identical to a fresh render. Intended for interactive/live-update hosts; initial mount reuses the string renderer, so mount cost and output are unchanged.

  Migration: none — additive entry point. `renderToSVGString` behavior is unchanged.

### Patch Changes

- @ggsvelte/spec@0.41.0

## 0.40.0

### Minor Changes

- d798f17: Add Crameri v8.0.1 categorical `*S` palettes and cyclic `*O` ramps. Cyclic schemes need an explicit domain period and wrap out-of-bounds.

  Migration: none — additive

### Patch Changes

- 23ac1af: Discrete colour legends on line, path, and step layers draw stroke segments instead of filled squares. A constant aes linetype appears on the matching key.

  Migration: none — internal colour-legend key style for line geoms

- 5e7dd00: Discrete colour legends on line-only plots keep stroke keys when linetype is mapped on a hidden or separate guide.

  Migration: none — internal colour-legend key style when linetype is mapped

- Updated dependencies [d798f17]
  - @ggsvelte/spec@0.40.0

## 0.39.0

### Minor Changes

- 799be44: Add `registerDefaultOrdinalColor()` for headless charts that use the built-in categorical palette or an explicit range. This registration keeps named categorical, ColorBrewer, sequential, and Crameri catalogs out of lean bundles; use `registerOrdinalColor()` when a spec selects a named scheme.

  Migration: none — additive.

### Patch Changes

- @ggsvelte/spec@0.39.0

## 0.38.2

### Patch Changes

- 18b49bd: Categorical color and fill scale training now skips redundant catalog lookups across adjacent runs, reducing pipeline time for long-form series data without changing first-seen scale domains.
- 488756c: Skip trimmed-string allocation when classifying ordinary ASCII categorical labels.
  - @ggsvelte/spec@0.38.2

## 0.38.1

### Patch Changes

- 8e99a6f: Headless charts now register the categorical axis planner only when they need a band axis. `@ggsvelte/core/render` and `registerBasic()` still install it.
- fa8f552: Headless charts now register color scale kinds the same way they register geoms. `@ggsvelte/core/render` and `registerBasic()` still install every kind.
- f6cc615: Headless charts now register continuous legend builders only with sequential or binned color. `@ggsvelte/core/render` and `registerBasic()` still install them.
- fa38a7e: Headless `runPipeline` now ships only the `default` and `void` theme tables. Named themes still resolve from `@ggsvelte/core` and `@ggsvelte/core/render` with no new caller argument.
- 7d2320b: Headless charts now register size/shape style scale families only when they map those aesthetics. `@ggsvelte/core/render` and `registerBasic()` still install both families.
  - @ggsvelte/spec@0.38.1

## 0.38.0

### Minor Changes

- eded7a2: Export `temporalGuideTypeMismatchError` so render and validate share one temporal-guide type check.

  Migration: none — additive

### Patch Changes

- fe365d1: Identity-stat stacked and filled columns now inspect the post-position height, so fill tooltips show shares and Total sums those shares.
- b3280eb: Reject temporal break and label options on an explicit band scale during render, matching validate().
- Updated dependencies [eded7a2]
- Updated dependencies [b3280eb]
  - @ggsvelte/spec@0.38.0

## 0.37.1

### Patch Changes

- 0de1c9c: # Draw constant-size canvas circles without per-point style objects

  Migration: none — internal. Same `moveTo` + `arc` + batched fill commands.

  The competitive colored scatter path allocated a geometry object per point via `resolvePointMark`. Filled circles of one size now write the path commands directly.

- f390b78: Cut high-volume categorical Canvas scatter paint time by rasterizing oversized circle batches through a cached scratch canvas.
- 9ca1d4e: # Defer identity-scatter grouping until inspect

  Migration: none — internal. Same group ids when inspect or the identity index reads them. Lines, stats, and dodge/stack still group during bind.

  Identity `geom_point` never buckets by group to draw. `buildFrame` no longer interns discrete color into a per-row id vector on that path. The first read of `groups` / `inputGroups` derives the same first-seen ids as before.

- 0d5b6f7: Skip RenderModel-only contract assembly when rendering a plot to an SVG string.
- 7a5b1a8: # Pack continuous scatter points in one pass

  Migration: none — internal. Same pixels, dropped rows, and source row indexes. Band scales and positional offsets still use the two-pass collector.

  Continuous identity scatter no longer allocates intermediate normalized x/y buffers. Normalize, drop non-finite positions, and write pixel coords in one loop — the same shape as the multi-series line hot path.

- d22be72: # Store categorical point colors as palette indexes

  Migration: none — internal. Same resolved fills. Continuous high-cardinality ramps still emit a string per mark.

  Categorical identity scatter no longer allocates a hex string per point. The batch keeps a short palette and a `Uint8Array` of indexes. Canvas fills once per palette entry.
  - @ggsvelte/spec@0.37.1

## 0.37.0

### Minor Changes

- 8cf6e4e: Add side-effect-free headless rendering and tree-shakeable basic geom registration subpaths.

  Migration: none — additive

### Patch Changes

- @ggsvelte/spec@0.37.0

## 0.36.0

### Minor Changes

- fa6f795: <!-- markdownlint-disable MD041 -->

  # Drop Tableau gradient ramps (`tableau_seq_*` / `tableau_div_*`)

  Remove all 30 ggthemes `tableau_gradient_pal` ordered-sequential and
  ordered-diverging ramps from the named scheme registry, scale engine, docs
  ramps index, and agent skill inventory.

  Migration: <https://ggsvelte.sh/guide/scales-guides>

  If you set `scheme: "tableau_seq_*"` or `scheme: "tableau_div_*"`, switch to
  another sequential ramp (`viridis`, ColorBrewer, Crameri `batlow`/`vik`, …)
  or pass an explicit `range`. Categorical Tableau schemes (`tableau10`,
  `tableau20`, `tableau_colorblind`, …) are unchanged.

### Patch Changes

- Updated dependencies [fa6f795]
  - @ggsvelte/spec@0.36.0

## 0.35.0

### Minor Changes

- 5dea633: # Add Crameri Scientific colour maps (continuous suite)

  Ship Fabio Crameri’s Scientific colour maps v8.0.1 as named sequential schemes
  (`batlow`, `vik`, `oleron`, … — 35 continuous maps). Use them like any other
  ramp:

  ```ts
  scaleFillContinuous({ scheme: "batlow" });
  ```

  ```svelte
  <ScaleFillContinuous scheme="batlow" />
  ```

  Migration: none — additive. Cyclic (`*O`) and categorical (`*S`) maps are not
  included yet.

### Patch Changes

- Updated dependencies [5dea633]
  - @ggsvelte/spec@0.35.0

## 0.34.4

### Patch Changes

- 5b6f317: Fix geom_qq_line Inspect: mid-stroke hover no longer teleports between line ends, and tooltips show theoretical/sample quantiles instead of a blank value row.

  Migration: none — bugfix.

- 8e07451: Fix y-axis title placement: position relative to the panel grid (`gridLeft - titleOffset`) instead of a hardcoded SVG `x=12`, so the title tracks the left margin and clears wide tick labels.
- Updated dependencies [8e07451]
  - @ggsvelte/spec@0.34.4

## 0.34.3

### Patch Changes

- 3b04a07: Fix geom_dotplot Inspect tooltips: hybrid identity+after_stat candidates now expose per-dot x (bin center) and stackpos instead of printing "–" for every mark.
- df6cb6a: Fix position-fill tooltips that printed absurd percentages (e.g. "87300%") by publishing post-position proportions as candidate y values, and emit a `percent-labels-out-of-range` advisory when scale labels are percent formats on non-proportion domains.
- 86964d8: Discrete colour/fill legend keys for point-family layers now use the layer's constant shape (param, aes constant, or default circle) instead of anonymous coloured squares, so multi-layer charts like Snow cholera (grey death points + red pump crosses) stay readable without colour alone.
- Updated dependencies [df6cb6a]
  - @ggsvelte/spec@0.34.3

## 0.34.2

### Patch Changes

- b1e675b: Drop Minard ring-anchor / false linked-selection guidance; teach independent dual panels when series cardinalities differ.

  Migration: none — skill reference only.

- Updated dependencies [b1e675b]
  - @ggsvelte/spec@0.34.2

## 0.34.1

### Patch Changes

- f93cc00: Document Minard-class ring-anchor points in multi-layer hit hygiene guidance.

  Migration: none — skill reference only.

- Updated dependencies [f93cc00]
  - @ggsvelte/spec@0.34.1

## 0.34.0

### Minor Changes

- cbb25bb: # Gate axis-inspect Total to stack/fill; clarify Playfair wheat chart

  Migration: none — additive (`RenderModel.layerPositions`). Parallel multi-series
  (identity/dodge) no longer show a default tooltip **Total** row —
  `groupTotal` is `null` when the axis group has no stack/fill layer; hosts that
  read `groupTotal` for comparison series must treat `null` as “no composition
  total.” Stacked and filled compositions still sum unique series contributions.

  Why: summing non-additive series (e.g. wheat price + weekly wage) invented a
  meaningless total. The gallery multi-series Playfair example now names units
  (quarter ≈ 8 bushels vs week) and a companion labor-cost ratio chart plots
  weeks of work per quarter.

### Patch Changes

- @ggsvelte/spec@0.34.0

## 0.33.0

### Minor Changes

- f1aa36d: # CLI host inspect intent (`--inspect`) closes the agent interaction gap

  Agents that only run `ggsvelte-render` never saw inspect×geom advisories
  (`INTERACTION_INSPECT_X_ON_COL`, …) because those fired only through Svelte
  `ondiagnostic`. Inspect mode stays host-only (not PortableSpec).

  - `ggsvelte-render --inspect auto|exact|x|y|xy` declares host intent and emits
    bar/col x-guide pure-collector codes on stderr with `source: "interaction"`.
  - Pure collectors and catalog messages for those codes live in `@ggsvelte/core`
    (`collectInspectIntentDiagnostics`, `INSPECT_GEOM_DIAGNOSTIC_CATALOG`); the
    Svelte host re-exports them so host and CLI share one implementation.
  - Alias geoms (`histogram`→`bar`) are rewritten so CLI matches host normalize.
  - Skill + CLI README document what the CLI covers vs host-only interaction.

  Migration: none — additive. Default render without `--inspect` is unchanged.

- f6cad53: Prefer exact inspect auto-mode for violin/boxplot/interval geoms, and advise when freescrolling x/y/xy guides are used on those band marks. Adds INTERACTION_INSPECT_AXIS_ON_* diagnostic codes (Migration: none — additive).

### Patch Changes

- 817efae: # Inspect x-guide advisories under coord_flip (#1409)

  Product decision: mode `x`/`xy` bar/col advisories still fire under
  `coord_flip`. The crosshair tracks the data-x band even when the guide is
  horizontal on screen, so it still cuts the filled mark.

  Catalog messages no longer claim the guide is always "vertical"; they name
  `coord_flip` so agents do not treat flip as a free pass to keep x/xy inspect
  on bar/col.
  - @ggsvelte/spec@0.33.0

## 0.32.1

### Patch Changes

- b6a2e33: Remap radial layout axis ticks through `scalesForCoordExpand` so expand:false / theta·r limits match sector fill (not the padded trained domain).
  - @ggsvelte/spec@0.32.1

## 0.32.0

### Patch Changes

- Updated dependencies [9f9fafd]
  - @ggsvelte/spec@0.32.0

## 0.31.2

### Patch Changes

- a740c50: # Unit-aware temporal axisFormatters for pin and tooltip

  Migration: none for authored labels — `dateLabels` / `labels` still override. **Default** tooltip header and floating crosshair axis labels now follow column precision (year → `1835`, month → `2024-07`, day → `2024-07-09`) instead of always stamping a calendar day or full datetime. Empty-space pins on year charts no longer show `1835-01-01`.

  Axis tick **spacing** is unchanged; only the shared `axisFormatters` default pattern tracks the channel unit.
  - @ggsvelte/spec@0.31.2

## 0.31.1

### Patch Changes

- @ggsvelte/spec@0.31.1

## 0.31.0

### Minor Changes

- 890a462: <!-- markdownlint-disable MD041 -->

  feat: coord_radial / coord_polar polar coordinates

  Port ggplot2 `coord_radial` (and the superseded `coord_polar` alias) for pie charts, coxcombs, and polar scatter.

  - PortableSpec `{ type: "radial", theta?, start?, end?, innerRadius?, expand?, clip?, reverse?, thetaLimits?, rLimits? }`
  - Helpers `coordRadial` / `coord_radial` and `coordPolar` / `coord_polar` (polar maps to radial with clip on)
  - Builder `.coordRadial()` / `.coordPolar()` and Svelte `<CoordRadial>` / `<CoordPolar>`
  - Core joint polar projector: points, filled sector paths from rects/cols/bars, path/segment tessellation
  - Square full-circle data rectangle; clip defaults off for radial and on for the polar alias

  Migration: none — additive. Prefer `coord_radial` for new work; `coord_polar` remains for ggplot2 spelling parity.

### Patch Changes

- Updated dependencies [890a462]
- Updated dependencies [493e941]
  - @ggsvelte/spec@0.31.0

## 0.30.2

### Patch Changes

- @ggsvelte/spec@0.30.2

## 0.30.1

### Patch Changes

- @ggsvelte/spec@0.30.1

## 0.30.0

### Minor Changes

- 796cb50: <!-- markdownlint-disable MD041 -->

  feat: circle-open point shape (unfilled ring)

  Add `"circle-open"` to the point shape registry (ggplot2 shape 1): an
  unfilled ring stroked in the mark's color channel, stroke width
  max(1, size/3). Available as a scalar `params.shape`, as a shape-scale
  range value, and through the shared `pointShapeGeometry` table, so SVG,
  canvas, and both legend renderers draw it consistently. Interaction hit-
  testing treats it as a circle of the same size.

  Appended to `POINT_SHAPE_NAMES` (not inserted), so default discrete shape
  assignments for domains of ≤ 6 levels are unchanged; a 7th level now assigns
  circle-open instead of throwing/cycling one level earlier.

  Migration: none — additive

- 796cb50: <!-- markdownlint-disable MD041 -->

  feat: stat_summary_rolling centered rolling-window summaries

  Add `stat: "summary_rolling"` on line and point layers: one output row per
  (group, unique x), summarizing y over the centered window
  |x − center| ≤ params.window/2. `params.window` (x data units, > 0) is
  required — the spec validator raises `summary-rolling-window-required` with a
  named fix and the core stat throws as the pipeline backstop. `params.fun`
  defaults to mean; pass "median" for a running median line. Partial windows
  at the series ends are kept (divergence from zoo's default NA padding), so a
  running line reaches both ends of the data. Windows never cross groups.

  Component-form registration follows the #1420 contract: a `GeomLine` /
  `GeomPoint` shell self-registers only its default stat, so a
  `stat="summary_rolling"` override needs one `registerSummaryRolling()` call
  at app startup (exported from `@ggsvelte/svelte` / `@ggsvelte/core`); spec-
  driven surfaces call `registerAll()` as before. Missing registration fails
  loudly with the register hint.

  Migration: none — additive

### Patch Changes

- 5249477: # Speed lean column parse, grouping, and canvas mark paint

  Migration: none — same scene geometry, group ids, and portable cell values for non-Date columns (still snapshot-isolated from caller mutation).

  Cut per-mount cost on competitive multi-series / scatter paths: lean `parsed()` no longer double-coerces nominal columns; pure number and pure non-ISO string columns take monomorphic fast paths; `isoEpochMs` rejects short labels before the regex; group id materialization avoids `Array.from` on 30k typed arrays; explicit `aes.group` skips unused discreteness probes; builder column snapshots use `slice` and share non-Date portable arrays; canvas points bucket interleaved categorical colors; solid path strokes skip unused `subpathBounds` scans.

- d3250a9: # Cut multi-series line / ordinal color mount cost

  Migration: none — same marks, group ids, and ordinal color assignments; competitive canvas adapter only changes harness chrome (void + color guide none) and data feed (named ref).

  Further #1468 hot-path work: `fieldType` reuses lean parse decisions (no second typeof walk); ordinal color training skips materializing a 30k values array when the source catalog is enough; continuous line geometry can bucket+pixel-map in one normalize pass; solid multi-series canvas strokes take a monomorphic path; identity frames fill `rowIndex` without `Uint32Array.from` callbacks. Competitive canvas mount uses named data + theme_void + `{ type: "none" }` color guide so legend layout is not paid on a marks-only fixture.

- 796cb50: <!-- markdownlint-disable MD041 -->

  fix: close three summary_rolling contract gaps found in review

  - `params.fun` "first"/"last" on summary stats silently plotted the window
    **maximum** (the point/line params union admits manual's keep transforms;
    `applySummaryFun`'s default branch aliased max). Tier-2 validation now
    rejects them with a named `summary-fun-unsupported` error, and the core
    summary registry throws on any out-of-registry fun as a backstop.
  - Tooltips on rolling-summary charts advertised only x; `summary_rolling`
    now publishes its summarized y to inspection like `summary_bin`.
  - Spec validation accepted `{ stat: "y" }` channels the renderer rejects:
    the style after-stat map now publishes `summary_rolling: ["y"]` (mirroring
    `summary_bin`), and the validator checks the y channel against the
    y-mappable column table (also closing the identical pre-existing
    `summary_bin` y-channel gap).

  Migration: none — invalid specs now fail validation instead of rendering
  wrong (or crashing); valid specs are unaffected

- Updated dependencies [70971d9]
- Updated dependencies [5249477]
- Updated dependencies [796cb50]
- Updated dependencies [70971d9]
- Updated dependencies [796cb50]
- Updated dependencies [796cb50]
  - @ggsvelte/spec@0.30.0

## 0.29.1

### Patch Changes

- 44124a6: # Elevate tooltip cards on dark, hcdark, 538, economist

  Raise default tooltip surfaces so tips read as floating cards on `dark`,
  `hcdark`, `fivethirtyeight`, and `economist`. Edition-2 dark elevates fill only;
  LEGACY dark elevates `tooltipPaper` only (border stays rgba grid-derived).
  hcdark also brightens tip ink. VR smoke golden `interaction-tooltip-dark.png`
  updates with the dark tip change.

- c851682: # Solarized tooltip surfaces for contrast

  Elevate tooltip cards on `solarized`, `solarizeddark`, `solarized_2`, and
  `solarized_2dark` using adjacent Schoonover base steps so tips no longer match
  the chart panel. Tip ink steps stronger than axis ink (base01/base1) for short
  reading chrome. Light solarized tip text is palette-native near-AA (4.39∶1).

- 5105cdc: # Tooltip overrides in themed() and sticky-when-elevated resolveTheme tips

  `themed()` accepts optional `tooltipPaper` / `tooltipInk` / `tooltipBorder` so
  complete themes can elevate the tip package above pure foundation derivation.

  `resolveTheme` object path uses sticky-when-elevated tip inheritance: named bases
  that store non-derived tip roles keep them when authors only tweak
  typography/accent/etc.; pure themes still re-derive tip from paper/panel/grid.
  Explicit ThemeSpec tip roles still win.

  No built-in problem-theme hex changes in this release slice — those follow in
  separate token PRs.

- Updated dependencies [44124a6]
- Updated dependencies [c851682]
- Updated dependencies [5105cdc]
  - @ggsvelte/spec@0.29.1

## 0.29.0

### Minor Changes

- 576fdbf: # Drop Tableau 10, Summer, Winter, and stone schemes

  Migration: <https://ggsvelte.sh/guide/upgrading#removed-tableau-10-summer-winter-and-stone-schemes>

  Remove six categorical schemes (and public `*_PALETTE` constants):
  `tableau10`, `tableau_summer`, `tableau_winter`, `tableau_miller_stone`,
  `tableau_superfishel_stone`, `tableau_nuriel_stone`.

  Prefer `observable10`, `colorblind`, `Dark2`, `pander`, or another remaining
  Tableau scheme (`tableau20`, `tableau_colorblind`, `tableau_jewel_bright`, …),
  or pass an explicit `range`.

  Skill inventory (`SKILL.md`, `references/scales-and-palettes.md`) drops the
  same schemes so agents no longer list them.

### Patch Changes

- Updated dependencies [576fdbf]
  - @ggsvelte/spec@0.29.0

## 0.28.0

### Minor Changes

- 15d7c79: # Faster continuous color and mapped style vectors at 100k (#1423)

  Migration: none — additive. New public helpers `buildRampLut`, `sampleRampLut`,
  and `RAMP_LUT_STEPS` are optional; `trainSequential` / `colorOf` behavior is
  the default path apps already use.

  - Sequential color scales train a dense ramp LUT (`RAMP_LUT_STEPS = 1024`);
    per-point `colorOf` is one clamp + index lookup after `t` is known.
  - Fixture mid/endpoints that land on table entries stay bit-identical to
    continuous `rampColor` (e.g. `t = 0`, `0.5`, `1` and log10 decades on
    black↔white). Other `t` values quantize to the nearest of 1025 samples —
    at most one sRGB channel step vs continuous piecewise-linear output
    (#1423 acceptance: LUT or documented tolerance).
  - `mappedPaintVector` / numeric / indexed style vectors resolve the scale once
    per unique source value, then fan out (bench columns cycle ~100–1000 levels).

  Local medians on 100k canvas points (before → after): color-log10 **~101 → ~38 ms**,
  mapped-style **~89 → ~66 ms**. Budgets in `benchmarks/budgets.json` tightened to match.

- 70c8c82: # Interaction: lazy candidate store behind a runtime hook (#1421)

  The interaction candidate store (hit-testing) no longer ships in the lean
  `@ggsvelte/core/render` graph and no longer builds during `runPipeline`:

  - Candidate construction runs through a runtime hook
    (`candidate-runtime.ts`, mirroring `temporal-runtime.ts`). The full barrel
    installs it via `install-candidates.ts`; the lean render entry omits it, so
    headless/SSR bundles drop ~95 KB raw of candidate-store/hit/spatial code
    (ggsvelte-svg 156.0 → 136.1 KB gzip, ggsvelte-canvas 148.6 → 128.6 KB gzip,
    measured same-tree).
  - `RenderModel.candidates` / `RenderModel.lineage` are now lazy getters that
    build the store once on first access. Full-entry behavior is unchanged;
    a `renderToSVGString` run never pays candidate-build cost at runtime.
  - Accessing either on a lean-entry model throws an `Error` naming the full
    entry. `semantic-viewport` resolves the store at interaction time.

  CI bundle guard: `benchmarks/competitive/lean-candidates-graph.test.ts`
  asserts the lean graphs exclude the candidate-store modules.

  Migration: none — additive behavior for `@ggsvelte/core` consumers;
  `@ggsvelte/core/render` consumers who read `model.candidates` or
  `model.lineage` must switch to the full `@ggsvelte/core` entry.

- 3217502: # Drop Accent, Paired, Grey, Google Docs, and Tableau multi-hue schemes

  Migration: <https://ggsvelte.sh/guide/upgrading#removed-accent-paired-grey-google-docs-and-tableau-multi-hue-schemes>

  Remove eight categorical schemes (and public `*_PALETTE` constants where they
  existed): `Accent`, `Paired`, `grey`, `gray`, `gdocs`,
  `tableau_green_orange_teal`, `tableau_red_blue_brown`,
  `tableau_purple_pink_gray`.

  Also remove chart theme `gdocs` and its Svelte shell `ThemeGdocs`.

  `scaleColorGrey()` / `<ScaleColorGrey />` still work by baking an explicit
  greyscale `range` (optional `start`/`end`). They no longer emit
  `scheme: "grey"`. Prefer `Dark2`, `tableau10`, `colorblind`, or `pander` for
  named categorical color; prefer `minimal`, `classic`, or `bw` for themes.

  Skill inventory (`SKILL.md`, `references/scales-and-palettes.md`,
  `references/themes.md`) drops the same schemes and theme so agents no longer
  list them.

- 5531a8d: # Drop spreadsheet/Stata-extra schemes and Excel/Calc/Stata Mono themes

  Migration: <https://ggsvelte.sh/guide/upgrading#removed-spreadsheet-highcharts-and-extra-stata-schemes-and-themes>

  Remove nine categorical schemes and their public `*_PALETTE` constants:
  `stata_s1color`, `stata_s1rcolor`, `stata_mono`, `hc`, `hc_dark`, `calc`,
  `excel`, `excel_fill`, `excel_new`.

  Also remove four chart themes (and their Svelte shells): `stata_mono`
  (`ThemeStatamono`), `calc` (`ThemeCalc`), `excel` (`ThemeExcel`), `excel_new`
  (`ThemeExcelnew`). Nothing with "Excel" remains in the product surface.

  Skill inventory drops the same schemes and themes.

  Switch removed schemes to `stata`, `tableau10`, `Dark2`, or `pander`.
  Switch removed themes to `stata`, `stata_s1color`, `bw`, `classic`, or
  `minimal`.

- ef631d6: # Tree-shaken registration: GGPlot apps bundle only declared geoms/stats

  Migration: <https://ggsvelte.sh/guide/upgrading#explicit-registration-for-spec-driven-charts>

  The `@ggsvelte/core` barrel no longer registers every stat frame builder and geom batch at module scope, and no longer installs Temporal on import. Registration is explicit:

  - `registerAll()` — full grammar + Temporal + interaction candidates (one-call pre-0.27 behavior), re-exported from `@ggsvelte/svelte`.
  - `registerBasic()` — identity-chart tier (what `@ggsvelte/core/render` still installs on import).
  - Per-family `registerSmooth()` / `registerBoxplot()` / … — granular opt-in; each generated `<Geom*>` component calls its own in a `<script module>` block, so importing a component is what pulls its code into the bundle.

  GGPlot registers basic geoms/stats + Temporal by default, so component-driven apps (including histograms, smooth, sf, … via `<Geom*>` children) need no change and now tree-shake every specialty geom/stat they do not declare. A Vite consumer rendering a point/line chart no longer bundles smooth/density_2d/sf/contour/violin/hex/boxplot code (CI-enforced via bundle attribution).

  **Breaking (pre-1.0):** spec-driven charts (`layers` prop, `spec`, or headless `runPipeline` / `renderToSVGString`) using specialty geoms/stats must call `registerAll()` once (or a per-family register function). A `stat="…"` override on a component child needs that stat's family register call too — the component registers only its default stat. Missing registration fails loudly with a "not registered in this build" error naming the fix. `ggsvelte-render` (CLI) registers the full grammar itself — no change.

### Patch Changes

- 89efa48: # Faster large-n loess (interpolate surface)

  Migration: none. Internal algorithm work; small-n outputs stay on the
  existing direct/exact path (R fixtures 23–24 bit-identical).

  For groups with more than 500 rows, loess switches to an interpolate
  surface modeled on R's default `surface="interpolate"` /
  `statistics="approximate"` path (1D kd-tree-style median partition, cubic
  Hermite blend of vertex fits, approximate SE). The previous direct path
  fitted a local model at every data point (O(n·q) with q ≈ span·n) and
  allocated a fresh weights buffer per evaluation; large-n SE was hundreds
  of milliseconds with large allocation churn.

  Measured `pipeline loess 5k` (loess+se, forced method): hundreds of ms →
  low double-digit ms; budget 710 → 45 ms. Scratch weights/`l` buffers are
  reused on both surfaces. New fixture 25 pins the large-n path against R's
  default loess.

- 6295520: # Not-registered errors name the family register function

  When a specialty stat/geom is missing from the build, the thrown error now names the precise fix — `registerSummary()`, `registerViolin()`, `registerHex()`, … (exported from both `@ggsvelte/core` and `@ggsvelte/svelte`) — instead of only the broad `registerAll()` / `registerBasic()` advice, and no longer suggests `registerBasic()` for specialty names it cannot cover. Non-obvious families map correctly (`bin_hex` → `registerHex()`, `ydensity` → `registerViolin()`, `bindot` → `registerDotplot()`). The hint maps are pure strings so the lean `@ggsvelte/core/render` graph stays free of the registration modules, with drift-guard tests keeping them in sync with the `register-*.ts` family modules.

- Updated dependencies [3217502]
- Updated dependencies [5531a8d]
  - @ggsvelte/spec@0.28.0

## 0.27.0

### Minor Changes

- a1184f3: # Interaction: columnar candidate datum + lazy axis groups

  Migration: none — additive. `CandidateStoreOptions.datum` keeps working; the
  new `datumColumns` seam and `LineageStore.internSingleton` are optional.

  Faster first-hover on dense charts: candidate stores now resolve
  source-backed datum values as per-batch columns (no per-candidate object
  churn) and build axis-group tables lazily on the first `group()` call. At
  100k points the first interaction query is ~60% faster (canvas cold scatter
  workload: 651 → 263 ms on an x86_64 dev host).

### Patch Changes

- Updated dependencies [0daf0ba]
  - @ggsvelte/spec@0.27.0

## 0.26.2

### Patch Changes

- b6d495a: # Faster density and loess stats

  Migration: none. Internal algorithm work; outputs preserved within the
  repo's existing parity contracts (R fixtures unchanged and green).

  Measured on a loaded x86_64 box:

  - `pipeline density 100k`: **~749 → ~42 ms** (budget 150 ms). Groups well
    above the grid size now evaluate the KDE by linear binning onto the
    evaluation grid plus an exact discrete gaussian convolution — O(n +
    grid × taps) instead of O(n × grid) pairwise kernel evaluations.
    Binning conserves mass and uses the same ±8·bw-truncated kernel values
    as the direct window sum, so the paths agree to binning error — well
    under the 5e-4 R-parity tolerance (R itself approximates by binned
    FFT). Small groups keep the exact direct path, so the R fixtures are
    unaffected. New characterization tests pin agreement with an
    independent direct evaluation, mass conservation, and weight
    normalization.
  - `pipeline loess 5k`: **~703 → ~239 ms** (budget 710 ms). The
    statistics loop's nearest-q window slides right monotonically across
    the sorted evaluation points (amortized O(n)) with a cold-selection
    fallback for single-x windows, and the weighted normal-equation
    moments accumulate once in scalar locals (bit-identical) instead of a
    per-point powers array plus a matrix rebuild per attempted degree.

- add63a4: # Faster small-chart fixed overhead

  Migration: none. Internal changes; outputs preserved (differential-tested
  and snapshot-green).

  Measured on a loaded x86_64 box, min-of-many: `pipeline stacked-bars 50x4`
  **~1.7 → ~1.1 ms** (budget 1.1 ms), `svg render stacked-bars 50x4`
  **~2.1 → ~1.1 ms** (budget 1.3 ms).

  - Tick labels no longer pay one `toLocaleString` ICU call per label per
    render. `formatEnUS` rounds the shortest decimal representation half-up
    — matching ICU exactly, including the `1.005 → "1.01"` case `toFixed`
    gets wrong — with exponential-repr values delegating to ICU; wired into
    `defaultTickFormat`, `defaultLogTickFormat`, and the `scales.*.labels`
    format-string helper. Differential-tested over 1M+ cases.
  - Multi-column group interactions (category × fill) intern each column
    raw and fold per-row intern ids into one numeric key instead of
    building per-row `cellKey` join strings; tuple identity and first-seen
    group numbering match the canonical path exactly, with fallback for
    non-primitive columns.

- 3b5b07f: # Faster SVG mark emission

  Migration: none. Internal renderer changes; emitted SVG is byte-identical
  (snapshot suite green).

  Measured on a loaded x86_64 box, min-of-many: `svg render scatter 100k`
  **~177 → ~88 ms** (budget 130 ms); `svg render scatter 10k` **~26 → ~12 ms**
  (budget 15 ms).

  - `renderPoints` grows one string monomorphically (the existing
    `pathRingData` pattern) instead of a 100k-slot parts array plus final
    join, reads style fields inline exactly as `resolvePointMark` does, and
    emits circles — the scatter default — directly with the opacity
    attribute composed in place. The old path computed
    `pointShapeGeometry` twice per mark (once in `resolvePointMark`, once
    in `pointShape`) and applied opacity via a per-mark string `.replace`.
    Non-circle shapes keep the exact `pointShape` + replace path.
  - Rect, segment, and glyph emitters get the same parts-array →
    single-string conversion.
  - @ggsvelte/spec@0.26.2

## 0.26.1

### Patch Changes

- 3828c57: # Faster candidate-store build

  Migration: none. Internal-only performance work in the candidate-store build
  path; no public API or behavior changes.

  Measured on a loaded x86_64 box (budgets were baselined on Apple Silicon),
  min-of-many reps:

  - hit-index build 100k: ~289 ms → ~208 ms
  - canvas cold scatter 100k: ~1161 ms → ~1150 ms (noisy; CPU profiles show the
    candidate-build share shrinking across every slice)

  Slices:

  - Coincident stacks derive from traversal-order runs instead of a
    `${panel}|${x}|${y}` string-keyed Map (NaN/±0-aware fallback preserved).
  - Per-bucket `Object.freeze` and singleton-lineage `Object.freeze` dropped;
    immutable by convention, matching the coincident-stack precedent.
  - Axis-token interning is kind-dispatched (number/string/boolean Maps keyed
    on the raw value) with peek-before-allocate, eliminating per-candidate
    `tokenKey()` strings and token objects on repeat hits.
  - Fast-path gating for non-finite anchors reads the NARROWED float32 column
    values, so doubles that overflow float32 to ±Infinity take the same
    historical ordering path as any other non-finite anchor.
  - Permutation-sort comparator reads precomputed token ranks and per-candidate
    layer ids — no `compareTokens` dispatch, no `scene.batches[…]` chases.
  - Single-batch all-points scenes reuse the main anchor quadtree instead of
    building an identical second tree.
  - Singleton lineage interning fast-paths through a direct key→ref Map while
    registering the same membership token as the general path.
  - The source-backed datum resolver hoists column arrays, style reads, and
    grouping per (layer, owning table) instead of seven `table.column(field)`
    walks plus cache probes per primitive.
  - Per-candidate columns are written into capacity-preallocated final typed
    arrays instead of growable `number[]` buffers plus conversion copies.

- 4e775d9: # Sort ribbon/area groups when x keys include missing values

  Migration: none. Ribbon/area groups with non-finite running coordinates no
  longer skip x-sorting, and finite rows sort in place so missing slots still
  split shaded bands into separate runs (ggplot2 NA gaps).

- 9b51ddf: # Faster mapped-style scale training and collection

  Migration: none. Internal-only performance work; no public API or behavior
  changes.

  Measured on a loaded x86_64 box, min-of-20 reps of `pipeline mapped-style
100k` (budget 132 ms): **~124 → ~56 ms**.

  - The source-catalog walk encodes each value once per row (was twice:
    `indexableKeys` and the catalog dedupe kept separate `Set` addictions).
  - Provably-continuous aesthetics (sequential/binned/identity numeric style
    scales) skip the full-column catalog dedupe walk entirely — the discrete
    resolutions that read the catalog are unreachable, decided from field
    discreteness metadata, never row data.
  - A single mapped frame (the common case) aliases its value column instead
    of rebuilding it with one push per row; multi-frame plots and
    Float64Array frame columns keep the historical concatenation.
  - `deriveGroups` interns homogeneous primitive single columns directly
    (SameValueZero groups exactly like the `cellKey` string, NaN/±0
    included), falling back to the canonical key path on the first Date or
    mixed-type column.
  - All-number style value columns convert to their semantic Float64 view in
    one fused loop instead of a per-element `cellToNumber` callback inside
    `Float64Array.from`.
  - @ggsvelte/spec@0.26.1

## 0.26.0

### Minor Changes

- 56b856b: # Export planStrata from the lean render entry

  Migration: none — additive. `@ggsvelte/core/render` now re-exports `planStrata` and
  the `Stratum` type. Canvas-mark charts can compose
  `runPipeline` + `planStrata` (lean) with `drawStratum`
  (`@ggsvelte/core/dom`) without importing the full `@ggsvelte/core` barrel,
  which installs the Temporal polyfill on import. Measured on the competitive
  canvas scatter entry: 237.7 → 144.7 KB gzip (−39%).

### Patch Changes

- @ggsvelte/spec@0.26.0

## 0.25.0

### Minor Changes

- 1fbbf45: # Drop Temporal polyfill from lean render bundles

  Migration: none — additive public `ensureTemporalPolyfill` and lean-render size win.

  Identity / numeric charts on `@ggsvelte/core/render` need no call-site change. Apps that parse non-UTC values from `@ggsvelte/spec` alone still get the polyfill via the public temporal facade (`parseTemporal`, column helpers) or `ensureTemporalPolyfill()`. Full `@ggsvelte/core` / `@ggsvelte/core/temporal` and agent `validate()` also register it.

  The polyfill is no longer a static import on the shared parse foundation. Lean client graphs keep ISO/UTC calendar helpers without shipping Temporal + jsbi (~50KB+ gzip).

### Patch Changes

- 36efe51: # Hoist source-backed candidate row locate once per mark

  Migration: none — candidate datum fields stay byte-identical; only repeated
  `SourceRegistry.locate` work for the same global row is removed from the
  source-backed datum resolver.

- 7d92209: # Index guide plans by aesthetic once when assembling the render model

  Migration: none — same guidePlanIds assignment and plan-list order on every scale decision.

  Pre-bucket plan ids by aesthetic so each decision indexes the bucket instead of rescanning the full guide plan list (O(D×P) → O(P+D)).

- 8074811: # Hoist per-iteration invariants in stats and frame helpers

  Migration: none — identical stat output and facet panel order.

  Hoist `Object.keys` / column resolution / encode-band keys above hot loops, store hex-bin cell coords at insert time, and drop the redundant all-true contour mask (#1312).

- 072640f: # Hoist candidate identity x-key column views once per frame

  Migration: none — group×x bucket keys and lineage membership stay byte-identical;
  only per-row conversion/parsed/position column work is removed from the identity index loop.

- 120b5de: # Index batch semantics when counting unknown scale values

  Binned color and sequential/binned numeric style scales count unknown training
  values from the batch-parsed `view.semantic` array instead of re-deriving each
  row via `semanticOf` (which re-paid encodeKey lookup or single-row parseColumn
  on temporal misses). Warning counts stay the same.

- d15954d: # Speed up multi-series line geometry and SVG path strings

  Migration: none — same path vertices, group order, style-split rules, and SVG d strings for linear and step curves.

  Cut redundant work on the competitive `line-3×N` path: continuous bucket finite-check without double normalize, skip x-sort when groups are already ordered, reuse style subpath arrays when stroke style is constant, monomorphic continuous position write, and a linear `pathData` fast path for dense SVG lines.

- 7c748ec: # Batch paint-vector resolution in geometry emitters

  Migration: none — same stroke and fill colours; fewer paint-vector calls and allocations per batch.

  Geometry emitters that already accumulate style-row indices now resolve colour once per batch instead of once per item (segments, line subpaths, curves, polygons, ribbons, area/density groups).

- 86c36ab: # Vertical band axes: truncate over-wide labels instead of hiding short ones

  Migration: none — same tick values and formatters; only which category labels stay visible under a left-margin width cap when thinning cannot shrink measured width, plus density thinning for crowded tall lists.

  When a categorical Y axis (native band Y, or categorical-on-Y after `coord_flip`) overflowed the left-margin cap, layout doubled `labelEvery` until almost every label was gone, even when the widest survivor never left the labeled set. Width-driven doubling now commits only when `maxLabeledWidth` actually shrinks (probing further doublings when a single step is a no-op); otherwise the path truncates with ellipsis and keeps short siblings labeled. A separate density pass still raises `labelEvery` when band step is below label height + min gap so crowded lists do not stack.

- Updated dependencies [d731a33]
- Updated dependencies [1fbbf45]
- Updated dependencies [b6b8a61]
  - @ggsvelte/spec@0.25.0

## 0.24.3

### Patch Changes

- a84fd4e: # Band interval project() normalizes only domain extremes

  Migration: none — identical projected spans for contiguous and non-contiguous
  band selections; lower cost on large category brushes.

  `projectedSpan` used to call `scale.normalize` for every selected key to find
  min/max centers. Centers are monotone in domain index, so it now tracks the
  extreme indices in one pass and normalizes only those two values.

- 47a660a: # Band-axis tick thinning no longer rebuilds every tick on each halving

  Migration: none — same chosen labelEvery, tick values, labels, and labeled flags;
  lower cost when a vertical band axis has many categories.

  Vertical band axes used to call `deriveTicks` once per `labelEvery` doubling
  during margin degradation. Only the `labeled` flag depends on every, so the
  loop now flips flags in place after a single derivation.

- 5d8c5b8: # Shortlist filled-area hits by subpath, not every vertex

  Migration: none — same hit ids and brush membership; lower pointer cost on dense areas.

  Filled path geometry (stacked `geom_area`, ribbons, bands) used to put every path
  vertex into the spatial shortlist. A stacked area of a few thousand rows then
  paid tens of milliseconds per hover. Index one AABB per filled subpath, expand
  to the winning vertex only after containment or axis-snap, and keep brush
  `queryRect` returning every vertex of a hit subpath.

- a8c2292: # Interpolate statAlign from the merge cursor

  Migration: none — same aligned grid, y values, and source-row lineage; lower cost on large G·U expansions.

  `statAlign` no longer binary-searches each group's series once per shared-grid
  x. The merge cursor already used for source-row lineage supplies the
  interpolation bracket, so the per-output-row path is linear in the expansion
  size.
  - @ggsvelte/spec@0.24.3

## 0.24.2

### Patch Changes

- 36569c5: <!-- markdownlint-disable MD041 -->

  # Push sf geometry leaves without spreading large arrays

  Migration: none — internal

  `expandSfLeaves` and `representativePointsForGeometry` used `out.push(...items)`.
  Past the engine argument limit a large nested GeometryCollection or MultiPoint
  threw `RangeError`. Leaves and points are now pushed one element at a time.
  - @ggsvelte/spec@0.24.2

## 0.24.1

### Patch Changes

- 45c6cc9: # Refresh package README front doors

  Migration: none — package README + skill docs only

  Rewrite the npm package READMEs for current APIs; treat them as shipped
  surfaces for changesets and CI; execute TypeScript fences in unit tests. Fix
  skill prose that still called 0.13.0 grammar-prop removal “planned.”

- 06afe2c: # Share frozen band domain across facet guide plans

  Migration: none — internal memory hygiene; guide plan domain contents and freeze contract unchanged.

  Under fixed facet scales, band axis guide plans reused to copy `scale.rawDomain`
  once per panel. Reuse the already-frozen array when present so panels share one
  object. Free scales still get distinct domains because each panel trains its own
  `rawDomain`.

- 95aa7b2: <!-- markdownlint-disable MD041 -->

  # Collect style scale values without spreading row columns

  Migration: none — internal

  Mapped style aesthetics collected frame values with `values.push(...mapped)`.
  Past the engine argument limit that threw `RangeError` on large data. Values
  are now pushed one element at a time, matching the colour collect path.

- Updated dependencies [45c6cc9]
- Updated dependencies [06afe2c]
- Updated dependencies [ea0c0b3]
  - @ggsvelte/spec@0.24.1

## 0.24.0

### Minor Changes

- 375f0d2: # Bucket batches by panel once per render

  Migration: none — additive

  `SceneView` nested a loop over batches inside its loop over panels, deciding
  membership with a per-pair `batch.panelIndex === i`. Batch count itself grows
  with panel count — the pipeline emits per layer per panel — so the product grew
  roughly with layers times panels squared.

  The SVG-string renderer and the canvas renderer already grouped once (issue 185) through `groupBatchesByPanel`, which was reachable only from
  `@ggsvelte/core/dom`. It is pure, so it now sits on `@ggsvelte/core` and all
  three renderers share one copy of the routing rule rather than three.

  Measured element reads of the batch list per render, with 24 batches: 2 panels
  48, 4 panels 96, 12 panels 288, 24 panels 576 before; 24 at every panel count
  after.

### Patch Changes

- a3de79e: <!-- markdownlint-disable MD041 -->

  fix: project a wide band selection without spreading the keys

  `SemanticViewportPanel.project()` derived a band selection's extent with
  `Math.min(...centers)` / `Math.max(...centers)`, one argument per selected key.
  `keys` is a plain `readonly string[]` on the exported selection type, so a wide
  enough band brush threw `RangeError: Maximum call stack size exceeded` instead
  of returning an extent. The ceiling is the engine's argument limit — around
  100 000 keys in V8, so a browser hits it well before Bun does.

  It now walks the keys once, tracking the smallest and largest center, so no
  selection size can overflow the call. Same extent as before for every selection
  that already worked, and unknown keys are still skipped.

- 12da8b8: # Read a band selection's ends without mapping every key

  Migration: none — internal

  `SemanticViewport.resolve` reports the first and last selected values on a band
  axis. It got them by mapping the whole key list through a `flatMap` used as a
  filter, allocating a short-lived array per key to read two values. It now scans
  inward from each end.

  Scope honestly: this is an allocation cleanup on a cold path, not a hot-path
  win. The only in-tree caller is the precise-bounds editor's apply handler, which
  calls `project` on the same selection a few lines later — and that still walks
  every key, doing more per key than the loop removed here. What this buys is
  simpler code and no per-key garbage; `SemanticViewportPanel` is exported, so
  external callers get it too.

  Behaviour is unchanged: a key the axis does not carry is skipped exactly as the
  map step dropped it, one match is both ends, and no match is still undefined.

- 8c9685f: # Decide the stacked-area align rescue without rescanning the grid per group

  Migration: none — internal

  Before rewriting a stacked-area frame, the auto-align rescue asks whether any
  group skips a shared-grid x inside its own range. It answered by walking the
  sorted grid once per group, and the "before this group starts" arm was a
  `continue` rather than a seek, so every group also paid for the whole prefix
  of grid values below its own minimum.

  Groups and distinct x both grow with the data and neither is capped, so that
  scan cost groups × grid-x. It now ranks the grid once and compares each group's
  size against the width of its own window, which is the same question answered
  by subtraction: every value a group holds is a grid value inside `[min, max]`,
  and `min` and `max` are themselves members, so the group is dense exactly when
  it holds one value per grid slot in that window.

  The decision is unchanged for every input, and so is the frame that follows
  from it.

  Scope honestly: the shape this helps is many series that each cover a dense
  window of a wider shared grid. A tidy stack where every group covers the whole
  grid already short-circuited on a size check, and when a group really does have
  a hole the rescue's own row expansion dwarfs the scan. On 100 staggered series
  over a 10,000-value grid the scan read 505,000 grid slots; it now reads 10,000.

- 8f75979: # Intern a stat mark's group lineage once instead of once per mark

  Migration: none — internal

  A stat mark's lineage is the whole group it summarizes. The per-group row bucket
  is built once and frozen, and `LineageStore` interns such an array by identity so
  a group is tokenized once however many marks point at it. Two things defeated
  that, and either one alone kept the work at marks × group rows:

  - The represented-rows fallback returned `[...baseRows]`. A clone is not frozen,
    so it never matched the identity cache and every mark paid a fresh set build,
    sort and join over its whole group. The three indexed arms directly above it
    already return the shared frozen bucket for exactly this reason.
  - The cache lookup sat behind `Object.isFrozen`, which walks the array in this
    engine. Guarding a hash lookup with a linear check costs one pass over the
    members per call — the very rescan the cache exists to avoid.

  Both quantities grow with the data: marks are stat output rows, and a group's
  size is a share of the input. For a single-group plot both are the row count, so
  the cost was quadratic. Measured on a `stat: "ecdf"` line, forcing the deferred
  candidate store:

  | rows | before   | after |
  | ---- | -------- | ----- |
  | 2000 | 572 ms   | 38 ms |
  | 4000 | 1987 ms  | 54 ms |
  | 8000 | 10203 ms | 84 ms |

  A `stat: "connect"` line goes from 21135 ms to 100 ms at 8000 rows. The curve is
  now flat where it used to quadruple with each doubling.

  This is construction work behind a lazy gate, so it does not show up in render
  timings — it lands as a freeze on the first hover, hit-test or keyboard
  traversal after a render.

  Lineage membership is unchanged: stats that narrow their group (`smooth`,
  `summary`, `boxplot`, binned counts) still clone and filter.

- e28fa5f: <!-- markdownlint-disable MD041 -->

  fix(core): hit-test stepped paths against the stairs the renderer draws, not the straight chord between authored vertices. `geom_step` (and `geom_line`/`geom_path` with `curve: "step" | "step-hv" | "step-vh"`) carried the step shape as a render-time flag, so hover and brush measured a line the user never saw — a pointer resting on the drawn stroke could report no hit at all. `path-step` now owns the drawn polyline for one authored edge and both the renderers and `closestPathEdge`/`pathSegmentsIntersectRect` read it.

- 4d23a25: # Build a band axis index once per scale, not once per panel

  Migration: none — internal

  Under the default fixed facet scales every panel is handed the same trained
  `PositionScale` object, but the semantic viewport built that scale's key→value
  index separately for each one. A plot with P panels over an axis of C
  categories walked the same domain P times and kept P copies of the resulting
  map alive for as long as the render model. Both quantities grow with the data,
  so the cost was O(P×C) where O(P+C) does.

  The viewport now memoises the index on the scale object itself, so panels that
  share a scale share one map. Free facet scales give each panel its own scale
  object and so still get their own index; nothing writes to the map after it is
  built.

  Scope honestly: this is construction work, not a per-row or per-pointer term —
  it runs once when the render model is assembled. Results from `resolve`,
  `project`, and `locate` are unchanged.

- Updated dependencies [f8e379c]
  - @ggsvelte/spec@0.24.0

## 0.23.0

### Minor Changes

- 50e9292: # CLI split: ggsvelte-render moves to @ggsvelte/cli

  The `ggsvelte-render` CLI moves to its own package, `@ggsvelte/cli` (ADR 0022).

  - `@ggsvelte/cli` (new): owns the `ggsvelte-render` bin; depends only on
    `@ggsvelte/core`, so agent sandboxes install the spec feedback loop without
    the Svelte component library. Also re-exports `runCLI`/`CLIIO` for
    spawn-free embedding.
  - `@ggsvelte/svelte` (breaking, pre-1.0 minor): no longer ships the
    `ggsvelte-render` bin. Migrate with `npm install -g @ggsvelte/cli` (or add
    `@ggsvelte/cli` as a dependency) — the command name and behavior are
    unchanged. `ggsvelte-codemod` still ships with `@ggsvelte/svelte`.
  - `@ggsvelte/core`: the `--version` help text no longer names
    `@ggsvelte/svelte`; `runCLI` reports the version its caller passes.

  Migration: <https://ggsvelte.sh/guide/upgrading#cli-moved-to-ggsvelte-cli>

- e57bdbf: # Lean render path

  Migration: none — additive

  Add lean chart import paths that drop TypeBox validation and the Temporal polyfill from identity-chart client bundles.

  - `@ggsvelte/core/render` — pipeline + SVG with basic geoms only (no heavy stats).
  - `@ggsvelte/core/temporal` — optional install for time scales / Temporal polyfill.
  - `@ggsvelte/spec/portable` — fluent builder that finishes with normalize only.
  - `GGBuilder.toPortable()` on the full package; `.spec()` still TypeBox-validates.

  Measured lean scatter path: ~327 KB → ~140 KB gzip (−57%). Full package default entry stays complete.

- 9ae7909: <!-- markdownlint-disable MD041 -->

  refactor: shared mark style resolvers for rects, segments, glyphs

  `@ggsvelte/core` now exports `resolveRectMark`, `resolveSegmentMark`, and
  `resolveGlyphMark` (with their `Resolved*Mark` types) beside the existing
  point/path resolvers, completing the renderer-neutral style table. The SVG
  string renderer, the canvas drawers, and the Svelte `Batch` component all
  resolve per-mark fill/stroke/dash/alpha through these shared functions.

  No rendering behavior changes — emitted SVG, canvas draw calls, and DOM
  output are unchanged. `@ggsvelte/svelte` picks up the internal refactor of
  `Batch.svelte` only.

  Migration: none — additive

### Patch Changes

- 1d68bcc: # Group facet rows once per layer instead of rescanning per panel

  Migration: none — internal

  Building panel frames sliced each layer once per panel, and each slice walked
  the layer's whole filtered table to keep the rows belonging to that panel. The
  useful work is one pass over the layer, but the cost was one pass per panel:
  O(P x N) where P is the panel count and N the filtered rows.

  Group each layer's rows by facet key once, then answer each panel with a lookup.
  Faceting on a 200-category field did 200 times the necessary row visits,
  multiplied again by layer count, on the main bind path before stats and scale
  training.

  The replicate paths (unfaceted, or a layer carrying none of the facet fields)
  also rebuilt an identical source-row array per panel; they now share one.

  Slices are unchanged for every layout the pipeline can build: same table
  instance or subset, same row order, same source-row lineage, across wrap, grid,
  partial-field replication, absent facet values, and empty tables. A panel
  identity missing a facet field its layer partitions on now throws where it used
  to replicate — no facet form can produce that, since `assertFacetForm` rejects
  wrap mixed with grid and every degenerate layout collapses to the unfaceted
  path.

  The trade is retained memory: each layer holds its grouping for the whole panel
  loop, so a many-layer faceted plot carries roughly one extra index per row per
  layer, where the per-panel arrays were previously garbage as soon as each frame
  copied them.

- 322bc60: <!-- markdownlint-disable MD041 -->

  perf(core): run the ISO shape regex once per string cell in `isIsoLikeString` (was twice), and hoist the kind-rank table out of `compareTokens` so the store-build sort comparator allocates nothing per call

- 97f739a: <!-- markdownlint-disable MD041 -->

  perf(core): binary-search `ringStarts` for a subpath's hole breaks instead of scanning the whole batch array per point-in-path test (O(R) → O(log R + local) per probe; R grows with polygon feature/hole count in choropleths)

- 8987d9c: <!-- markdownlint-disable MD041 -->

  perf(core): resolve outline mask sources with one per-layer index instead of rescanning every batch per outline in `buildInteractionMasks` (O(B²) → O(B) over geometry batches; this path recomputes on every hover/legend emphasis change)

- ccdab47: # Gather the y window per grid row in the 2-D KDE

  Migration: none — internal

  `productKdeGrid`, which builds the density surface behind `geom_density_2d`,
  sorted samples by x and slid an x window across each grid row, but tested y one
  sample at a time in the innermost loop. Every grid row therefore re-walked the
  whole x band and threw away the samples outside `±8σy` individually. It now
  gathers each row's y window once, so neither axis is scanned per cell.

  The share of wasted visits grows with the data, because the bandwidth shrinks as
  `n^(-1/5)` while the x band keeps admitting the same fraction: 16% of visited
  pairs cleared no y window at n = 200, 64% at n = 20 000. On a 4 000-point cloud
  over the default 100 × 100 grid the visit count drops from 9.50M to 2.25M, and a
  50 000-point cloud renders 1.29× faster end to end.

  The surface is unchanged bit for bit — the gather keeps samples in ascending-x
  order, so the kernel terms are still added in the same sequence, and a
  non-finite `y` is still admitted rather than dropped. When the y window already
  reaches every row there is nothing to prune, so the gather is skipped and the
  sorted arrays are read directly.

- c8d7484: <!-- markdownlint-disable MD041 -->

  fix(core): lean path — mixed ISO+number columns stay non-temporal; tag lean lifecycle surfaces

  - `@ggsvelte/core/render` no longer classifies columns like `["2024-01-01", 5]` as temporal (numbers were epoch-ms near 1970).
  - Register `@ggsvelte/core/render`, `@ggsvelte/core/temporal`, and `@ggsvelte/spec/portable` in `lifecycle.json`.

- 9e43af7: <!-- markdownlint-disable MD041 -->

  refactor: probe-scoped hit geometry replaces the threaded containment memo

  Internal only — no public API or behavior change. `createHitGeometry` now
  hands out probe handles: `probePoint(px, py)` answers `distance`/`contains`
  and `probeRect(lo, hi)` answers `intersects`, each owning its own
  containment cache. The cache map no longer travels through four signatures,
  and point and rect containment can no longer be mixed by mistake. The two
  pass-through modules that only restated the interface — candidate-store-
  spatial.ts and candidate-store-spatial-refine.ts — are gone, so a store now
  builds one hit-geometry object instead of two.

- 488f170: <!-- markdownlint-disable MD041 -->

  perf(core): cache filled-path containment per brush rect in queryRect — an interior brush over a filled area/polygon ran a full point-in-polygon walk per candidate (O(K×V)); one cached walk per subpath per query (O(K+V))

- a54207b: # Window polygon hole rings instead of rescanning the batch

  Migration: none — internal, except a narrowed input contract on `pathData`

  SVG serialization, canvas tracing, and the coord hole remap each scanned the
  whole batch-wide `PathsBatch.ringStarts` array to find the ring breaks inside
  one subpath. A shared `ringCuts` helper binary-searches the window instead, so
  a batch with S filled subpaths and R hole rings drops from O(S x R) to
  O(S log R) per SVG render and per canvas frame. Hit testing got the same search
  inline in #1301; it now shares the helper.

  This only bites maps whose parts carry holes: with no holes the batch omits
  `ringStarts` and every call site short-circuits ahead of the helper. Where holes
  are common, R grows with S — 3000 counties with a lake each cost 9 million
  compares per frame before.

  `ringStarts` ascending order is now documented on `PathsBatch` and on the
  exported `pathData`. Both producers emit it ascending, so every in-tree caller
  is unaffected. A caller hand-building an unsorted array for `pathData` used to
  get its out-of-order breaks anyway (paired into the wrong rings); those breaks
  are now dropped instead.

- 4870c0c: <!-- markdownlint-disable MD041 -->

  fix(core): reject invalid auto-scale timezones early; lean date axes use timeTicks without Temporal

  - `assertTemporalConfiguration` still validates `timezone` when the parser is `"auto"` (no more silent fall-through to generic parse failures).
  - Lean `@ggsvelte/core/render` date-axis charts fall back to `timeTicks` + `formatTime` when the temporal runtime is not installed, instead of throwing from `planTemporalAxis`.

- 146c2c8: # Derive tile resolution once per axis instead of once per row

  Migration: none — internal

  `emitBandTiles` passed `defaultResolution(frame.xNumeric)` straight into a call
  inside its per-row loop. JavaScript evaluates arguments eagerly, so a continuous
  axis re-derived that value on every row even when a mapped or param width made
  the callee ignore it. `resolution()` scans the whole column into a Set and sorts
  the distinct values, so a `geom_tile` heatmap on continuous axes was O(n²) in
  its cell count: a 200x200 grid scanned 40,000 values 40,000 times, per axis.

  Derive it once per axis before the loop. Band axes are unchanged — they pass a
  literal `1` and never reach `resolution()`.

  Output is identical for every input; only how often the value is derived changes.

- Updated dependencies [e57bdbf]
- Updated dependencies [58356ea]
- Updated dependencies [1a9ec15]
  - @ggsvelte/spec@0.23.0

## 0.22.0

### Minor Changes

- 74caf57: <!-- markdownlint-disable MD041 -->

  feat(core): warn when every connected-mark group has one observation

  Band/discrete x joins the default grouping interaction (ggplot2 parity), so
  an area or line with a discrete series aesthetic can derive one group per
  (category, series) cell and silently degenerate every ribbon or stroke. Line
  and area batches now emit `group-single-observation` — ggplot2's geom_path
  warning, extended to area — naming the aes.group remedy.

  Migration: none — additive (new warning name; no existing surface changed).

- bd1a10e: <!-- markdownlint-disable MD041 -->

  fix(core): auto-align sparse stacked-area groups instead of rendering floating polygons

  Stacked area groups whose continuous x samples skip an interior grid point
  used to chord straight across the hole while the stack below varied,
  rendering disembodied polygons — silently. The default identity path now
  auto-applies the align stat (interpolate between a group's observed samples,
  zero outside its range) and emits a new `stack-align-applied` advisory.

  The rescue stands down — keeping today's geometry — when the x scale may
  train discrete, when a group repeats an x value, or when the expansion would
  exceed its budget (the new `stack-align-skipped` warning discloses that
  case). Aligned frames keep source-row lineage for grid points that coincide
  with observed samples, so hover/tooltip/keyboard inspection still reach real
  data (this also lights up inspection on explicit `stat: "align"` layers).

  Migration: none — additive (new diagnostic names; no existing surface changed).

### Patch Changes

- Updated dependencies [bd1a10e]
  - @ggsvelte/spec@0.22.0

## 0.21.0

### Patch Changes

- @ggsvelte/spec@0.21.0

## 0.20.0

### Patch Changes

- @ggsvelte/spec@0.20.0

## 0.19.0

### Minor Changes

- 2054672: <!-- markdownlint-disable MD041 -->

  Remove ColorBrewer Set1/Set2/Set3 categorical schemes

  Migration: <https://ggsvelte.sh/guide/scales-guides>

  Drop the poorly named Set1/Set2/Set3 palettes from the scheme registry,
  runtime tables, docs catalog, and agent skill. Dark2, Paired, and Accent
  remain. Specs that used `scheme: "Set1"|"Set2"|"Set3"` (or brewer
  `palette` of those names) no longer validate — switch to another ordinal
  scheme (e.g. `Dark2`, `tableau10`, `colorblind`) or an explicit `range`.

### Patch Changes

- Updated dependencies [2054672]
- Updated dependencies [31bdf1c]
  - @ggsvelte/spec@0.19.0

## 0.18.0

### Minor Changes

- 68cc5ec: <!-- markdownlint-disable MD041 -->

  fix(docs): capacity-matched palette specimens; drop tableau_traffic

  /palettes always plotted the 8-squadron Armada tonnage bars. Short palettes
  cycled colours and long palettes left most swatches unused. Specimens now pick
  a real HistData series with exactly as many categories as the palette has
  colours (polio 2–3, Armada men 4–10, Langren 11–12, chest sizes 13–16, cholera
  districts 17–24).

  Also remove the Tableau Traffic categorical scheme (`tableau_traffic` /
  `TABLEAU_TRAFFIC_PALETTE`) — the red/yellow/green KPI triples were a weak
  showcase ramp and are not kept in the docs or skill tables.

  Migration: <https://ggsvelte.sh/guide/scales-guides>

  If you set `scheme: "tableau_traffic"`, switch to another ordinal scheme
  (e.g. `tableau10`, `Set1`, or an explicit `range`).

- 5627ff9: <!-- markdownlint-disable MD041 -->

  perf(spec): split render path off TypeBox schema validation

  Browser chart bundles no longer load `schema-declarations` / `typebox/compile`
  by default. `runPipeline` / `assemblePortableSpec` still run `normalize()` plus
  TypeBox-free structural gates. Full schema `validate()` remains on the agent
  path (`validate()`, builder `.spec()`, CLI).

  Migration: none — additive for new structural-gate exports; CLI still validates
  with TypeBox while browser render uses normalize + structural gates only

### Patch Changes

- Updated dependencies [68cc5ec]
- Updated dependencies [4b059b0]
- Updated dependencies [5627ff9]
  - @ggsvelte/spec@0.18.0

## 0.17.0

### Minor Changes

- ac618ad: <!-- markdownlint-disable MD041 -->

  fix(svelte): guard bar/col xy inspect and box GeomText chrome

  Explicit inspect.mode x/xy on GeomBar/GeomCol now emits four interaction
  advisories (plain guide-through-bar, then stronger bisect-value-label
  warnings). GeomText hover/pin chrome is a measured rectangular box instead
  of a point ring. Auto mode was already exact for bar/col.

  Migration: none — additive diagnostics and presentation defaults

- 3f72e4c: <!-- markdownlint-disable MD041 -->

  feat(theme): base + igray + map + solid chart themes (ggthemes minimalist family)

  Clean-room port of ggthemes `theme_base()`, `theme_igray()`, `theme_map()`,
  and `theme_solid()`. (This family ships no palettes in ggthemes.)

  - Theme `base`: base-R graphics defaults — white panel with a black frame
    (panel.border; axis.line is blank in the theme_grey lineage), black ticks,
    no grid, black text, bold rel(1.2) title on base 16.
  - Theme `igray`: the theme_gray inverse — white panel over a gray90
    (`#e5e5e5`) surround with a matching gray90 major grid.
  - Theme `map`: every axis/panel/grid element blank — marks only, for maps.
    Converges with `void` in this token model (both keep the title).
  - Theme `solid`: removes every non-geom element. This model has no
    suppress-title role, so R's blanked title flattens into the shared
    void-like surface (documented on the token block).
  - Svelte shells `ThemeBase`, `ThemeIgray`, `ThemeMap`, `ThemeSolid`; docs
    `/themes` gains the four portraits.

  Migration: none — additive

- 92a9a6c: <!-- markdownlint-disable MD041 -->

  feat(theme): calc + excel + excel_new chart themes and palettes (ggthemes spreadsheet family)

  Clean-room port of the ggthemes spreadsheet family: `theme_calc()` +
  `calc_pal()`, `theme_excel()` + `excel_pal()`, `theme_excel_new()` +
  `excel_new_pal()`.

  - Theme `calc`: LibreOffice Calc defaults — white panel, gray70 (`#b3b3b3`)
    border and y-major grid, no axis lines, black text, 13px title.
  - Theme `excel`: the Excel 97 classic look — `#c0c0c0` gray panel, black
    y-major grid and panel border (theme_bw chrome per this port's lineage).
  - Theme `excel_new`: current Excel defaults — `#595959` text, hairline
    `#bfbfbf` y-grid, no ticks, no border, plain 14px title. R's blank axis
    titles flatten into the shared roles (documented on the token block).
  - Palettes for ordinal color/fill scales: `calc` (12 chart colors), `excel`
    (Excel 97 line/point set, `scale_colour_excel`), `excel_fill` (Excel 97
    area set, `scale_fill_excel`), `excel_new` (the default "Office Theme"
    accents — ggthemes ships 50 named Office themes; only the default is
    registered, documented subset).
  - Svelte shells `ThemeCalc`, `ThemeExcel`, `ThemeExcelnew`; docs `/themes`
    gains the three portraits (each paired with its own scheme) and
    `/palettes` gains the four cards.

  Migration: none — additive

- cafc230: <!-- markdownlint-disable MD041 -->

  feat(theme): stata chart themes and palettes (ggthemes Stata schemes)

  Clean-room port of ggthemes `theme_stata()` + `stata_pal()` with
  `scale_colour_stata()` / `scale_fill_stata()`.

  - Theme `stata` (s2color): the default Stata look — ltbluishgray (`#eaf2f3`)
    plot region around a white panel, matching y-major grid, black axis lines
    and ticks, no panel border. Sizes from the stata_gsize ratios (base 11,
    axis 10, title 14, axis title 10). R's dknavy title colour folds into the
    single ink role; the bottom legend position is not expressible
    (documented on the token block).
  - Theme `stata_s1color`: the older s1 look — white plot/panel, gs14 y-grid,
    black panel border.
  - Theme `stata_mono` (s2mono): gs15 plot region, dimgray y-grid, no border.
  - Palettes for ordinal color/fill scales, one scheme per `stata_pal()`
    variant: `stata` (s2color, the ggthemes default), `stata_s1color`,
    `stata_s1rcolor`, `stata_mono` — 15 colors each, resolved from Stata's
    named color table in source order.
  - Svelte shells `ThemeStata`, `ThemeStatas1color`, `ThemeStatamono`; docs
    `/themes` gains the three portraits (each paired with its own scheme) and
    `/palettes` gains the four cards.

  Migration: none — additive

- 8bcf87c: <!-- markdownlint-disable MD041 -->

  feat(scale): thirty tableau gradient ramps (ggthemes tableau_gradient_pal set)

  Clean-room port of every `tableau_color_pal` ordered-sequential (15) and
  ordered-diverging (15) ramp — the `scale_*_gradient_tableau` /
  `scale_*_gradient2_tableau` family — completing the Tableau palette set.

  - 15 `tableau_seq_*` ramps: blue-green, blue-light, orange-light (7 stops
    each) and the single-hue blue, orange, green, red, purple, brown, gray,
    gray-warm, blue-teal, orange-gold, green-gold, red-gold ramps (20–21
    stops each).
  - 15 `tableau_div_*` ramps: orange-blue, red-green, green-blue, red-blue,
    red-black, gold-purple, red-green-gold, sunset-sunrise, the four
    *-white variants, orange-blue-light, and temperature (7 stops each).
  - Values are verbatim copies of the upstream YAML tables in source order.
    Stop counts exceed `MAX_PAINT_STOPS` safely: ramps are interpolation
    tables for continuous/binned scales and are re-sampled by the colorbar,
    never emitted as raw paint stops (documented in the module header).
  - Resolution follows the ColorBrewer pattern: a new
    `packages/core/src/scales/tableau-ramps.ts` family module consulted as
    the fallthrough in `resolveSequentialPipelineRange` and
    `resolveOrdinalPaletteStops` (Tableau ramps also work ordinally, like the
    brewer sequential tables).

  Migration: none — additive scheme names only.

### Patch Changes

- 9cce304: <!-- markdownlint-disable MD041 -->

  feat(spec): export schema-derived `GUIDE_REFERENCE` for every guide type

  `GUIDE_REFERENCE` / `guideReferenceList()` publish each public guide variant
  (`legend`, `colorbar`, `colorsteps`, `axis`, `none`) with channels, props from
  the matching `*GuideSpec`, and Svelte/helper names. The docs site uses this for
  `/reference/guides`.

  Migration: none — additive

- e9e40b3: <!-- markdownlint-disable MD041 -->

  feat(spec): export schema-derived `SCALE_REFERENCE` for every Scale* surface

  `SCALE_REFERENCE` / `scaleReferenceList()` publish each public scale helper
  from `SCALE_CAPABILITIES` (plus Colour/Ordinal aliases) with family, aesthetics,
  params from position/color/style schemas, and guide notes. The docs site uses
  this for `/reference/scales`.

  Migration: none — additive

- Updated dependencies [9cce304]
- Updated dependencies [3f72e4c]
- Updated dependencies [e9e40b3]
- Updated dependencies [92a9a6c]
- Updated dependencies [cafc230]
- Updated dependencies [8bcf87c]
  - @ggsvelte/spec@0.17.0

## 0.16.0

### Minor Changes

- 8e3b64b: <!-- markdownlint-disable MD041 -->

  feat(scale): economist categorical palette (ggthemes scale_colour/fill_economist)

  Registers the `economist` scheme for ordinal color/fill scales: the nine
  ggthemes Economist fg colors in the fill palette's full-capacity order
  (blue-gray, dark blue, blue, light blue, dark green, light green, dark red,
  pink, gray). ggthemes re-selects hues per n; this port flattens to the fixed
  n = 9 order, so prefix subsets approximate the smaller-n picks. The docs
  themes page now demos the Economist theme with its own palette, and the
  palettes page gains the Economist card.

  Migration: none — additive

- b4a58c1: <!-- markdownlint-disable MD041 -->

  feat(theme): economist_white + solarized_2 themes, few + fivethirtyeight palettes (ggthemes completions)

  Clean-room ports completing four already-shipped ggthemes families.

  - Theme `economist_white`: ggthemes `theme_economist_white(gray_bg = TRUE)` —
    the Graphic Detail blog variant of `theme_economist`: white panel on
    light-gray (`#ebebeb`) paper, dark-gray (`#c9c9c9`) major grid, economist
    chrome otherwise unchanged.
  - Themes `solarized_2` / `solarized_2dark`: ggthemes `theme_solarized_2()`
    light/dark — the theme_grey-flavored Solarized variant (base2 panel, base3
    grid, no frame; R's misspelled `reabase01` axis-line key resolves to NA,
    so no axis line — documented on the token block).
  - Palettes for ordinal color/fill scales: `few` (Few "Medium", the
    `scale_colour_few` default), `few_light` (the `scale_fill_few` default),
    `few_dark`, and `fivethirtyeight` (blue/red/green). ggthemes reserves
    Few's first value (Gray) for non-data parts at n = 1; the fixed lists are
    the eight data colors in source order, matching ggthemes' prefix picks.
  - Svelte shells `ThemeEconomistwhite`, `ThemeSolarized2`,
    `ThemeSolarized2dark`; docs `/themes` gains the three portraits (the Few
    and FiveThirtyEight themes now demo with their own palettes) and
    `/palettes` gains the four cards.

  Migration: none — additive

- 1256265: <!-- markdownlint-disable MD041 -->

  feat(scale): ptol and canva categorical palettes (ggthemes ptol_pal / canva_pal)

  Clean-room port of ggthemes `ptol_pal()` and `canva_pal()`.

  - `ptol`: Paul Tol's qualitative palette (SRON/EPS/TN/09-002) at full
    capacity — the n = 12 selection. ggthemes re-selects the set per n; this
    port flattens to the fixed full-capacity order (prefix subsets
    approximate the smaller-n picks, documented on the constant), matching
    the economist palette's precedent.
  - `canva`: the `scale_*_canva` default "Fresh and bright" (4 colors,
    extracted from `data/canva_palettes.rda`). ggthemes ships 150 named
    four-color Canva palettes; only the default is registered (documented
    subset, same call as excel_new's Office themes).
  - Docs `/palettes` gains the two cards (21 total).

  Migration: none — additive

- 65bce1d: <!-- markdownlint-disable MD041 -->

  feat(theme): solarized + solarizeddark chart themes and solarized palette

  Clean-room port of ggthemes `theme_solarized()` (light and `light = FALSE`)
  and `scale_colour_solarized()` / `scale_fill_solarized()`.

  - Themes `solarized` and `solarizeddark`: theme_bw geometry on Schoonover's
    rebased tones — base3/base03 panels, base2/base02 grids, base1/base01
    chrome and text, transparent plot background, framed panel, blue `#268bd2`
    accent. As with the other ports, R's darker title step (rebase0) flattens
    into the single ink role.
  - Palette `solarized` for ordinal color/fill scales: the eight Solarized
    accents with ggthemes' default blue first, then source order — ggthemes'
    max-L*a*b-distance selection is order-degenerate at n = 8. The same accent
    ramp serves both themes; only the base tones flip (Schoonover's design),
    so no separate dark scheme is registered.
  - Svelte shells `ThemeSolarized` / `ThemeSolarizeddark`; docs `/themes` gains
    both portraits (paired with the solarized scheme) and `/palettes` gains
    the Solarized card.

  Migration: none — additive

- 537f6ae: <!-- markdownlint-disable MD041 -->

  feat(scale): fourteen tableau categorical palette variants (ggthemes tableau_color_pal regular set)

  Clean-room port of every remaining `tableau_color_pal(type = "regular")`
  variant, completing the regular Tableau set alongside the existing
  `tableau10`. Values are verbatim copies of the upstream YAML tables in
  source order (ggthemes' n picks are prefix walks, so the fixed lists match
  exactly).

  - `tableau20` — the classic paired Tableau 20.
  - `tableau_colorblind` — Tableau's colorblind-safe 10.
  - `tableau_seattle_grays` (5), `tableau_traffic` (9),
    `tableau_miller_stone` (11), `tableau_superfishel_stone` (10),
    `tableau_nuriel_stone` (9), `tableau_jewel_bright` (9),
    `tableau_summer` (8), `tableau_winter` (10),
    `tableau_green_orange_teal` (12), `tableau_red_blue_brown` (12),
    `tableau_purple_pink_gray` (12), `tableau_hue_circle` (19).
  - Docs `/palettes` gains the fourteen cards (29 total).

  The ordered-sequential and ordered-diverging Tableau ramps are a separate
  follow-up (they feed the sequential scheme registry, not the categorical
  one).

  Migration: none — additive

- 1ba87f8: <!-- markdownlint-disable MD041 -->

  feat(theme): gdocs + hc + hcdark + pander chart themes and palettes (ggthemes web/tech family)

  Clean-room port of the ggthemes web/tech family: `theme_gdocs()` +
  `gdocs_pal()`, `theme_hc()` default/darkunica + `hc_pal()`, and
  `theme_pander()` + `palette_pander()`.

  - Theme `gdocs`: Google Docs defaults — white panel, `#cccccc` major grid,
    black x-only axis line, no ticks, `#757575` text, plain 20px title.
  - Themes `hc` / `hcdark`: Highcharts default and darkunica — y-only major
    grid (`#D8D8D8` / `#707073`), no border. `hcdark` documents one deviation:
    R leaves axis text at theme_grey's dark grey (dark-on-dark); this port
    uses the style's `#A0A0A3` text colour for axis text and ticks.
  - Theme `pander`: pander defaults — dashed `#bebebe` grid (R "grey"),
    grey ticks, bold 14.4px title, no visible border.
  - Palettes for ordinal color/fill scales: `gdocs` (6 hues × 4 strengths,
    copied verbatim including the upstream teal-2 duplicate), `hc` (10),
    `hc_dark` (11, verbatim with trailing repeats), `pander` (Okabe-Ito hues
    in pander's order, `#999999` for black).
  - Svelte shells `ThemeGdocs`, `ThemeHc`, `ThemeHcdark`, `ThemePander`; docs
    `/themes` gains the four portraits (each paired with its own scheme) and
    `/palettes` gains the four cards.

  Migration: none — additive

- 6d4352a: <!-- markdownlint-disable MD041 -->

  feat(theme): wsj chart theme and five wsj palettes (ggthemes theme_wsj / scale_*_wsj)

  Clean-room port of ggthemes `theme_wsj()` and `wsj_pal()` with
  `scale_colour_wsj()` / `scale_fill_wsj()`.

  - Theme `wsj`: Wall Street Journal chrome — "brown" paper `#f8f2e4`, dotted
    black y-grid only, x axis line and ticks, no y line/ticks, big bold title
    (rel(2) of base 12). R's `title_family = "mono"`, bold axis text, and blank
    axis titles flatten into the shared font/weight roles (documented on the
    token block); the colors6 red `#c72e29` accent pairs unmapped marks with
    the wsj palette.
  - Palettes for ordinal color/fill scales, one scheme per `wsj_pal()`
    variant: `wsj` (colors6, the ggthemes default), `wsj_rgby`,
    `wsj_red_green`, `wsj_black_green`, `wsj_dem_rep`.
  - Svelte shell `ThemeWsj`; docs `/themes` gains the WSJ portrait (paired
    with the wsj scheme) and `/palettes` gains the five WSJ cards.

  Migration: none — additive

### Patch Changes

- Updated dependencies [8e3b64b]
- Updated dependencies [b4a58c1]
- Updated dependencies [1256265]
- Updated dependencies [65bce1d]
- Updated dependencies [537f6ae]
- Updated dependencies [1ba87f8]
- Updated dependencies [6d4352a]
  - @ggsvelte/spec@0.16.0

## 0.15.2

### Patch Changes

- 3fe70c3: <!-- markdownlint-disable MD041 -->

  perf(svelte): cache candidate semantic keys by lineage membership

  Interval, selection, and mask projection walk every candidate. Marks that
  share a lineage (smooth eval grids) now expand membership once and reuse
  the key bag. Single-candidate paths stay O(L) on first hit.

  Migration: none — internal speedup only

- aeac77b: <!-- markdownlint-disable MD041 -->

  perf(svelte): expand legend lineages once per lineage id

  buildLegendEntryKeyIndex shared membership Sets across candidates with the
  same lineage id (smooth eval grids). Lineage is no longer re-walked once
  per mark. Candidate-local rowIndex still attaches without mutating the
  shared bag.

  Migration: none — internal speedup only

- b08d256: <!-- markdownlint-disable MD041 -->

  perf(core): O(log B) style bin lookup for binned size/shape/group

  Binned style scales and style-driven grouping used linear findIndex over
  break edges on every mapped row. styleBinIndex binary-searches the same
  left-closed contract (B ≤ 64). Color binned scales already did this.

  Migration: none — internal speedup only

- Updated dependencies [3fe70c3]
- Updated dependencies [aeac77b]
- Updated dependencies [b08d256]
  - @ggsvelte/spec@0.15.2

## 0.15.1

### Patch Changes

- 095865f: <!-- markdownlint-disable MD041 -->

  fix(core): honor strokePaint and glow on segment, rule, and spoke

  `SegmentParams`, `RuleParams`, and `SpokeParams` already declared `strokePaint`
  and `glow`, and `SegmentsBatch` already had slots for both, but packing never
  called `layerPaintFromParams`. Authored gradients and glow validated then
  disappeared. Shared segment packing now resolves paint the way line/curve/ribbon
  do, SVG and canvas draw it, and solid fallbacks land when stroke is otherwise
  null.

  Migration: none — params that previously did nothing now render

- 4883364: <!-- markdownlint-disable MD041 -->

  refactor(core): collapse the finalize pipeline chain into one module

  The finalize phase had hop-only modules that only redeclared and
  forwarded the same run-state blob. One entry, `finalize(PipelineRunState)`,
  now owns layout → geometry → contracts → candidates → RenderModel.
  Layout and geometry stay in their own files. Public `RenderModel` shape
  is unchanged.

  Migration: none — internal collapse only

- 3607ef1: <!-- markdownlint-disable MD041 -->

  perf(core): density_2d KDE uses a sorted-x sliding window

  Product-Gaussian grid evaluation sorts samples by x once and slides an
  x-window across each grid row, so far-away points are not examined when
  bandwidth is local. Same ±8σ product kernel and isoline path as before.

  Migration: none — internal speedup only

- c0d1e63: <!-- markdownlint-disable MD041 -->

  perf(svelte): expand each lineage id once for key and interval resolve

  Smooth and other aggregate eval-grid marks share one lineage membership
  across many candidates. resolveSemanticKeys and
  lineageRowIndexesFromCandidates now walk each lineage id once instead of
  re-spreading O(C·L) times. Diagnostics for empty lineages still fire per
  candidate.

  Migration: none — internal speedup only

- Updated dependencies [4883364]
- Updated dependencies [3607ef1]
- Updated dependencies [c0d1e63]
  - @ggsvelte/spec@0.15.1

## 0.15.0

### Minor Changes

- d4c969b: <!-- markdownlint-disable MD041 -->

  feat(inspect): let a layer opt out of inspection

  An area mark reports distance 0 everywhere it is painted, so a full-panel
  background band outranks every point and stroke beneath it: the tooltip binds to
  the band and the reader can never reach the data. Set `inspect={false}` on that
  layer (or `"inspect": false` in the spec) and its marks never become tooltip,
  hover, or keyboard-traversal candidates.

  It travels with the spec, so a JSON round trip and a headless render agree with
  the browser. Rect hit maths is unchanged, so layers that want an area tooltip —
  bars, tiles, heatmaps — keep one.

  Migration: none — additive

- b80a3b1: <!-- markdownlint-disable MD041 -->

  feat(core): month-day axes read "Apr 1", and refuse labels they cannot fill

  A month-day axis carried its values correctly but formatted them through the
  datetime path, so ticks read `2000-04-01 00:00:00 UTC` — the reference year
  exposed in the one place a reader was guaranteed to look. Axis ticks, the
  crosshair, and the tooltip header now read `Apr 1`.

  `fullLabel` is fixed too. It is not the visible tick, which is exactly why the
  leak was quiet, and it reaches the guide plan.

  The automatic interval ladder drops week and year for this kind. A year tick on
  a one-year axis is the same tick twice, and a week tick implies a weekday that
  belongs to the reference year rather than to the data. Day, month, and quarter
  remain; an authored `dateBreaks` is still honoured as given.

  `dateLabels` now rejects tokens a month-day axis cannot fill honestly. The rule
  is that a token is legal if and only if the month and the day determine it, so
  `%m %b %B %d %e %q` are accepted and year, clock, zone, and weekday tokens are
  refused with a message naming the offending token. `%a` is refused for the same
  reason as `%Y`: 1 April fell on a different weekday in 812 than in 2001, so
  printing one would invent a fact.

  Migration: none — additive

- 2e0811b: <!-- markdownlint-disable MD041 -->

  feat(core): project month-day values so the year actually collapses

  `temporalKind: "monthDay"` validated and authored but did not yet change what a
  chart drew. Now it does: values reach the scale with their year replaced by the
  reference year, so two observations of the same calendar day from different
  years occupy one position.

  The projection sits in `positionColumn` and `positionValuesToNumeric`, the two
  doors into scale space, so marks, trained domains, annotation intercepts and
  stat frames all agree. It is idempotent — a binned median of already-projected
  instants is another already-projected instant, and re-projecting it is a no-op.

  A month-day axis defaults to the `md` parser rather than `auto`, which would
  read `"04-05"` as a category and never take the temporal path at all.

  Two preflight gates learned the same exemption a `time` axis already has: a
  field parsing as `date` is exactly what a month-day axis expects to be handed,
  not a contradiction. Without both, `y: "bloomDate"` threw
  `temporal-parse-failed`.

  Migration: none — additive

- 6c44565: <!-- markdownlint-disable MD041 -->

  feat(spec): month-day scale surface — the `md` parser and `temporalKind: "monthDay"`

  Plotting observations from many years against the calendar day they fell on
  had no representation. Authors faked it by projecting every value onto an
  invented reference year and carrying that year in their data — which is how
  the Kyoto cherry-blossom lesson ended up shipping a `bloomRefDate` column
  whose only job was to be thrown away by the axis.

  `temporalKind: "monthDay"` says it directly: the year collapses inside the
  scale, so the same calendar day from any year shares one position.

  ```svelte
  <ScaleYMonthDay
    reverse
    domain={["05-10", "03-18"]}
    breaks={["04-05", "04-15"]}
  />
  ```

  Values, `domain`, and `breaks` all drop the year. They resolve through a new
  `md` parser, which takes `MM-DD`, the ISO recurring form `--MM-DD`, or a full
  date whose year it discards. It joins the partial-date family beside `ym`,
  `my`, and `yq`, and — like them — is never chosen by automatic inference.

  **Month and day survive; day-of-year does not.** Those differ for every leap
  year, which is exactly the bug the reference-year trick used to introduce.

  This ships the authoring surface: helpers, builder methods, generated
  components, schema, and validation. Rendering follows.

  Colour scales keep `date | datetime`. Month-day is a position idea and
  nothing asked for it there.

  Internally `TemporalScaleKind` is a new type, deliberately not a widening of
  `TemporalKind`. `TemporalKind` is also what parsing a value _returns_, and no
  value parses to `monthDay` — it is a projection applied afterwards. Splitting
  them keeps `decision.kind === conversion.requestedKind` comparisons honest at
  compile time.

  Migration: none — additive

### Patch Changes

- 97f3e2c: <!-- markdownlint-disable MD041 -->

  fix(theme): flat tooltip chrome for gridless themes

  Gridless themes (tufte, void) derive a transparent tooltip keyline and omit the
  default "Click to pin" affordance so minimal-ink charts keep flat interaction
  chrome (#1069). Pinning still works; only the instructional footer is silent.
  Themes that draw a grid keep the hairline border and pin hint. Inspect configs
  with `pin: false` also omit the affordance.

  Migration: none — additive visual for gridless themes only

- cd09bd8: <!-- markdownlint-disable MD041 -->

  feat(spec): export schema-derived `GEOM_REFERENCE` for every geom

  `GEOM_REFERENCE` / `geomReferenceList()` walk SpecDeclarations and publish
  each geom's summary, defaults, allowed stats and positions, and param docs.
  The docs site uses this for `/reference/geoms` so Svelte props stay in step
  with `schema/v0.json`. Also documents five previously undescribed params
  (`pointrange`/`crossbar` `funMin`/`funMax`, `function.args`).

  Migration: none — additive

- 40c3376: <!-- markdownlint-disable MD041 -->

  fix(data): drop `bloomRefDate` from the Kyoto teaching dataset

  The column projected each observation's day-of-year onto the year 2001 so a
  date axis could draw it. Two things were wrong with that. It shipped a
  fabricated year inside published data — no other copy of Aono's record has
  anything like it — and it preserved day-of-year rather than month-day, so
  **204 of 838 rows disagreed with `bloomDate` by a day**. Year 812 bloomed on
  1 April and the column said 2 April.

  `temporalKind: "monthDay"` removes the need for it. The year now collapses
  inside the scale, where it is a private implementation detail.

  This is a bundled teaching/demo dataset, not a product API contract. Anyone
  still mapping `y: "bloomRefDate"` should map `y: "bloomDate"` and give the
  axis a month-day scale:

  ```svelte
  <GGPlot data={kyotoSakura} aes={{ x: "year", y: "bloomDate" }}>
    <ScaleYMonthDay reverse domain={["05-10", "03-18"]} />
  </GGPlot>
  ```

  `bloomDate` (the real observation) and `bloomDoy` are unchanged. Anyone who
  needs the old projection can compute it, but the month-day scale is the
  correct answer and does not have the leap-year fault.

  The getting-started lesson migrates with it, so the spec it teaches now
  contains no year outside the `year` column itself.

  Guide: <https://ggsvelte.sh/guide/scales-guides#date-and-time-axes>

- cd3ee72: <!-- markdownlint-disable MD041 -->

  feat(spec): export schema-derived `POSITION_REFERENCE` for every position

  `POSITION_REFERENCE` / `positionReferenceList()` publish each position
  adjustment's summary, `positionParams` (from the PositionParams schema for
  jitter/nudge), and compatible geoms. The docs site uses this for
  `/reference/positions`.

  Migration: none — additive

- e969b35: <!-- markdownlint-disable MD041 -->

  feat(spec): export schema-derived `STAT_REFERENCE` for every stat

  `STAT_REFERENCE` / `statReferenceList()` publish each statistical transform's
  summary, after_stat columns (`STAT_COLUMNS`), and compatible geoms (inverted
  from `GEOM_REFERENCE`). The docs site uses this for `/reference/stats`.

  Migration: none — additive

- cc0b0cd: <!-- markdownlint-disable MD041 -->

  refactor(core): one constructor for post-stat LayerFrame

  `statLayerFrame` owns the shared post-stat frame fields, yStatColumn default,
  measure forward, NO_ROW lineage, and style/extras spreads. Matching
  `frame-stats-*` adapters call it instead of hand-writing the same literal.
  function/map/manual/unique/sf stay on their own shapes until a later pass.

- Updated dependencies [06fc8e9]
- Updated dependencies [8541dc6]
- Updated dependencies [3e9d5fa]
- Updated dependencies [95f2c1d]
- Updated dependencies [cd09bd8]
- Updated dependencies [d4c969b]
- Updated dependencies [b80a3b1]
- Updated dependencies [6c44565]
- Updated dependencies [cd3ee72]
- Updated dependencies [e39ea45]
- Updated dependencies [e969b35]
  - @ggsvelte/spec@0.15.0

## 0.14.1

### Patch Changes

- @ggsvelte/spec@0.14.1

## 0.14.0

### Minor Changes

- 6ca5c5d: <!-- markdownlint-disable MD041 -->

  spec/core: give the post-normalize geom a type the compiler can check (#1042)

  `normalize()` rewrites five convenience geoms away — `histogram` to `bar`,
  `freqpoly` to `line`, `jitter` to `point`, `hline` and `vline` to `rule` — so
  only 44 of the 49 names reach the render pipeline. Its return type still named
  all 49, which is why every per-geom switch in core needed a `default:` arm. A
  geom missing from one of them rendered nothing, or got the wrong inspect mode,
  in silence.

  The alias rewrite is now data: `ALIAS_GEOMS` and `GEOM_ALIASES` in
  `@ggsvelte/spec`, with `NormalizedGeomName`, `NormalizedLayerSpec` and
  `NormalizedSpec` derived from them. `normalize()` returns `NormalizedSpec` and
  core carries that type through binding, so the two big switches and the
  path-projection table are exhaustive: a new geom is a compile error until every
  one of them names it.

  `PortableSpec` and the emitted JSON Schema are unchanged — `histogram` and the
  rest are still legal input. `STAT_Y_COLUMNS` is now keyed by `StatName` and
  total, which names the ten stats that publish no y-mappable column instead of
  hiding them behind a `?? []`.

  Also fixes a geom lookup that walked the prototype chain. A layer named after
  an inherited `Object` property — `geom: "constructor"`, `"toString"`,
  `"valueOf"` — lost its `stat` and `position` in `normalize()` and then failed
  validation with a shape error instead of the `unknown-geom` did-you-mean the
  error contract promises. Every geom name is now an own-key lookup.

  Migration: <https://ggsvelte.sh/guide/upgrading#0-12-to-0-13>

- 9c22922: <!-- markdownlint-disable MD041 -->

  Semantic viewport owns client→plot mapping via `locate`; surface deletes `plot-px`.

  `SemanticViewport.locate(clientX, clientY, rect)` maps capture-element client coordinates into scene pixels (CSS scale, zero-size guard, no OOB clamp). `createSemanticViewport` now takes a single options object including `sceneSize`. Interaction `setInspection` takes `CandidateFacts` only — `SceneHit` / `hitFromCandidate` / `plot-px` are gone (were never public exports).

  Migration: none — additive

### Patch Changes

- efeea7f: <!-- markdownlint-disable MD041 -->

  fix(core): type diagnostic codes at emit sites

  PipelineWarning, Advisory, PipelineError, ScaleConfigError, and
  ScaleDiagnostic code fields are catalog unions. Wrong codes fail at
  compile time; the regex source scanner is retired (#1043).

- 28ffaf0: <!-- markdownlint-disable MD041 -->

  Generate Geom* shells from the spec schema (`GEOM_PARAM_KEYS`) so param lists are no longer hand-copied. Schema param keys such as `fillPaint`, `strokePaint`, and `glow` now forward into layer params when set on the corresponding shells.

- Updated dependencies [6ca5c5d]
- Updated dependencies [28ffaf0]
  - @ggsvelte/spec@0.14.0

## 0.13.0

### Minor Changes

- dfa1ba0: <!-- markdownlint-disable MD041 -->

  Remove the seven deprecated grammar props from `<GGPlot>` (`theme`, `scales`,
  `coord`, `facet`, `labs`, `guides`, `legend`) and the `LayerDescriptor` type
  alias. Compose grammar as declaration-only children; use
  `MarkLayerDescriptor`. Run `npx ggsvelte-codemod --write` on old source.

  Migration: <https://ggsvelte.sh/guide/upgrading#0-12-to-0-13>

- 3e463ae: <!-- markdownlint-disable MD041 -->

  feat(core): resolve after_stat color/fill outside density_2d (#953)

  Migration: none — additive

  `aes(fill = after_stat(count))` on histograms and the same pattern for
  `density` / `ncount` / `ndensity`, plus count and density stats, now map
  into continuous fill/color scales and legends. Shared `colorColumns`
  helper; `STAT_COLOR_COLUMNS` extended so #915 no longer warns for these.

- cce4f5a: # One diagnostic prose source (#987)

  - Move `PIPELINE_ERROR_CATALOG` into `@ggsvelte/spec` (re-exported from core)
  - Dual-channel codes share `DUAL_ERROR_PROSE` so summary/fix cannot drift
  - Rename validation code `scale-manual-domain-range` → `color-manual-domain-range`
  - Docs error-reference imports pipeline error prose from `@ggsvelte/spec`

  Migration: <https://ggsvelte.sh/guide/upgrading#0-11-to-0-12>

### Patch Changes

- f6d99d5: <!-- markdownlint-disable MD041 -->

  fix(core): emit dual-channel scale diagnostics from structured facts

  Scale-training rich diagnostics (break-outside-domain, baseline transformed
  origin) are built at emission time with typed facts. Evidence is no longer
  recovered by parsing human-readable warning messages. Catalog completeness
  is primary via a typed emission registry (#628).

- d800541: <!-- markdownlint-disable MD041 -->

  refactor(core): host disambiguatedLabels next to domain labeling

  Move the scale-domain label helper out of legend layout builders into
  domain-labels.ts. Public export and legend re-export stay stable.

- 5b54dcb: # Extract dataChecks layer walk; per-layer style/color evidence (#844)

  Move geom/stat type rules, field existence, and channel collection into
  `validate-data-checks-layer.ts` so `dataChecks` is a thin orchestrator
  (evidence → walk → style/position/color checkers).

  Style and color scale checks now take the same per-use `evidenceForUse`
  path as position (#609): multi-table layers that share a field name keep
  their own type view, so a later quantitative layer no longer last-wins-hides
  an earlier sequential/finite-style mismatch.

  Migration: none — validation is stricter only for multi-table same-name
  field cases that previously under-reported scale-type-mismatch.

- d4934b0: <!-- markdownlint-disable MD041 -->

  perf(core): memoize geom_map join index across facet panels

  Fortified map table + byKey index are built once per LayerBinding (WeakMap)
  instead of once per panel. `map-region-missing` is also emitted at most once
  per layer per run.

- 20a3e17: <!-- markdownlint-disable MD041 -->

  perf(core): O(E) contour polyline stitch (no Array.unshift)

  Backward isoline extend used `chain.unshift` per edge and re-filtered
  adjacency for degree-1 seeds. Push into a prefix + reverse once, and keep
  remaining degrees + an endpoint-edge stack so stitch is linear in edge count.

- 58bccd6: <!-- markdownlint-disable MD041 -->

  perf(core): precompute per-point-batch maxRadius for hitTest

  Variable aes(size) used to re-scan `batch.sizes` on every pointer probe.
  Build stores max(batch.size, …sizes)×1.25 on the spatial point-batch entry
  so resolveTopmostHit only expands the query pad from that value.

- ee099ba: <!-- markdownlint-disable MD041 -->

  refactor(core): inline empty pipeline barrels and type satellites

  Delete pure re-export facades and one-type satellites in packages/core
  pipeline. Collapse panel-layout from 34 files to 7 by inlining sole-importer
  modules into chrome, facet, single, and the orchestrator.

- 3c5fba6: <!-- markdownlint-disable MD041 -->

  refactor(core): collapse boxplot geometry family; delete dead smooth-line write

  Merge the 12-file boxplot geometry tree into geometry-boxplot.ts +
  geometry-boxplot-body.ts. Delete orphaned geometry-smooth-line-write.ts
  (no src/ importers; only a test kept it alive).

- Updated dependencies [dfa1ba0]
- Updated dependencies [5b54dcb]
- Updated dependencies [cce4f5a]
  - @ggsvelte/spec@0.13.0

## 0.12.0

### Minor Changes

- 3ec23b0: # Add geom_path — data-order polylines (#788)

  ggplot2 `geom_path` connects observations in row/data order within each group (no x-sort). `geom_line` continues to sort by x.

  - PortableSpec: `geom: "path"` (PathLayer, same params as line)
  - Builder: `.geomPath()`; Svelte: `<GeomPath />`
  - Core: reuses line path batch builder with `sortByX: false`

  Migration: none — additive

- c2e3856: <!-- markdownlint-disable MD041 -->

  feat(#789): first-class geom_step (hv / vh / mid)

  Add `geom: "step"` with `params.direction` matching ggplot2 geom_step:
  default `"hv"`, plus `"vh"` and `"mid"`. Surfaces: JSON/schema, builder
  `.geomStep()`, and `<GeomStep />`. Step corner emission is shared across SVG,
  canvas, and coord projection (`path-step.ts`). Existing `line` +
  `curve: "step"` mid-style remains.

  Migration: none — additive

- f2c0997: <!-- markdownlint-disable MD041 -->

  feat: geom_blank for scale training without marks (#791)

  Add ggplot2-style `blank` geom that trains scales from mapped aesthetics and
  emits no geometry batches or interaction candidates. Surfaces: PortableSpec,
  `geomBlank()`, and `<GeomBlank>`.

  Migration: none — additive

- e90a228: <!-- markdownlint-disable MD041 -->

  feat(geom): linerange, pointrange, and crossbar interval family (#793)

  ggplot2-compatible range geoms beyond errorbar: stem-only linerange, stem +
  mid point pointrange, and box + mid line crossbar (width/fatten). Builder and
  `<Geom*>` sugar included.

  Migration: none — additive

- 38af6a8: <!-- markdownlint-disable MD041 -->

  feat: geom_curve curved connectors (#794)

  Add ggplot2-style `curve` geom: curved connectors from (x,y) to (xend,yend)
  tessellated as a quadratic Bezier in panel px (aspect-safe curvature). Params:
  curvature (default 0.5), angle (degrees, default 90), ncp (density knob).
  One path subpath per row; one semantic candidate per curve.

  Intentional subset: quadratic Bezier approximation, not full grid xspline.
  Migration: none — additive

- cac7d43: <!-- markdownlint-disable MD041 -->

  feat(#795): geom_count + stat_sum overplotting counts

  Add `stat: "sum"` (after_stat `n` and `prop` within group) and `geom: "count"`
  sugar (point marks; size defaults to `{ stat: "n" }`). Also
  `.geomPoint({ stat: "sum" })` / `<GeomCount />`.

  Migration: none — additive

- f0f379c: <!-- markdownlint-disable MD041 -->

  feat(#797): geom_function + stat_function named analytic curves

  Portable registry (`identity`, `dnorm`, `pnorm`, `linear`) evaluated on a
  grid — domain from `params.xlim`, own continuous `aes.x`, or peer-layer x.
  Surfaces: `.geomFunction()`, `<GeomFunction />`, example `line/function`.

  Migration: none — additive

- 40a43f9: # Add geom_bin_2d + stat_bin_2d heatmap (#799)

  2D rectangular binning with after_stat `fill=count` by default (ggplot2
  `geom_bin2d` / `stat_bin_2d`). Reuses edge-rect geometry and 1D break helpers.

  - PortableSpec: `geom: "bin_2d"` / `stat: "bin_2d"` with `params.bins`,
    `binwidth`, and `drop`
  - Builder: `.geomBin2d()`; Svelte: `<GeomBin2d />`
  - Color binding accepts after_stat columns (`count`, `density`, `ncount`,
    `ndensity`) for fill

  Migration: none — additive

- 158576b: # Add geom_hex / stat_bin_hex — hexagonal bin heatmap (#800)

  ggplot2-compatible 2D hexagonal binning heatmap:

  - Stat `bin_hex`: pointy-top axial lattice; fill defaults to after_stat count
  - Geometry: one closed path subpath per occupied hex
  - Surfaces: PortableSpec, `.geomHex()`, `<GeomHex />`
  - Params (v1): `bins` (default 30), `drop` (default true), `alpha`, `linewidth`

  Migration: none — additive

- a832c75: <!-- markdownlint-disable MD041 -->

  feat: geom_contour + stat_contour isolines (#801)

  Add `geom: "contour"` (default `stat: "contour"`) for open isoline polylines
  over a regular continuous x×y×z grid. Levels from `params.breaks`,
  `binwidth`, or `bins` (default 10, min..max inclusive). Clean-room marching
  squares (no R/C++). Builder `.geomContour()` and Svelte `<GeomContour />`.

  v1: open path polylines only; no contour_filled / irregular triangulation /
  default color-by-level. Incomplete grid cells are skipped; groups without a
  usable grid or levels are dropped with a warning.

  Migration: none — additive

- c11861d: <!-- markdownlint-disable MD041 -->

  # feat: geom_density_2d_filled closed KDE rings (#802 phase 2)

  Add `geom: "density_2d_filled"` / `stat: "density_2d_filled"` with builder
  `.geomDensity2dFilled()` and Svelte `<GeomDensity2dFilled />`. Same product
  Gaussian KDE as density_2d; closed isoline rings become filled paths. Open
  rings are dropped with a warning. Fill defaults to `after_stat(level)` via
  `ColorBinding.statColumn`.

  Migration: none — additive

- b90e651: <!-- markdownlint-disable MD041 -->

  feat: geom_density_2d + stat_density_2d KDE isolines (#802)

  Add `geom: "density_2d"` (default `stat: "density_2d"`) for bivariate product
  Gaussian KDE isolines. Bandwidth MASS bandwidth.nrd then kde2d h/4 (or
  `params.h`); grid `n`×`n` (default 100) over a 5%-expanded data range;
  levels via breaks / binwidth / bins. Clean-room MS via shared contour
  helpers. Builder `.geomDensity2d()` and Svelte `<GeomDensity2d />`.

  v1: open polylines only — no density_2d_filled, no weights, no contour_var
  other than density. Groups with fewer than two points are dropped with a
  warning.

  Migration: none — additive

- ccbb798: <!-- markdownlint-disable MD041 -->

  feat: geom_dotplot + stat_bindot histodot stacked dots (#803)

  Add `geom: "dotplot"` (default `stat: "bindot"`) for histodot stacked points:
  fixed bins via shared bin-breaks, one point per observation, stackdir
  up|down|center|centerwhole, stackratio, and diameter from binwidth × x-scale
  (dotsize; size px override). y is after_stat `stackpos` only. Builder
  `.geomDotplot()` and Svelte `<GeomDotplot />`.

  v1: histodot only — no Wilkinson dotdensity, no binaxis=y, no weights.

  Migration: none — additive

- 7f89e9c: <!-- markdownlint-disable MD041 -->

  feat(geom): geom_qq + geom_qq_line normal Q–Q plots (#804)

  ggplot2-compatible Q–Q scatter and reference line: `aes.sample`, `stat_qq` /
  `stat_qq_line` (normal theory quantiles + quartile line), builder
  `.geomQq()` / `.geomQqLine()`, and `<GeomQq />` / `<GeomQqLine />`.

  Migration: none — additive

- 78fef28: <!-- markdownlint-disable MD041 -->

  feat: geom_quantile + stat_quantile linear RQ lines (#805)

  Add `geom: "quantile"` (default `stat: "quantile"`) with linear y~x
  quantile regression at `params.quantiles` (default 0.25/0.5/0.75).
  Builder `.geomQuantile()` and Svelte `<GeomQuantile />`.

  v1: linear rq only (no rqss / formula / weights). Pinball-minimizing
  order-statistic intercept; pairwise-slope exact search for small n.
  Migration: none — additive

- 0ab78a4: <!-- markdownlint-disable MD041 -->

  feat(geom): add geom_rug marginal edge ticks (#806)

  ggplot2-compatible rug layer: short ticks along panel edges with `sides`
  (`bltr`) and panel-fraction `length`. Builder `.geomRug()` and `<GeomRug />`.

  Migration: none — additive

- a120bed: <!-- markdownlint-disable MD041 -->

  feat: geom_map fortified region join for choropleths (#808)

  Add ggplot2-style `map` geom: join a fortified map table to value rows via
  `aes.map_id` and `params.map` / `params.mapId`. Coordinates from map
  `long`+`lat` or `x`+`y`; optional multipoly `group`. Renders closed filled
  paths per region; missing regions drop with `map-region-missing` warning.

  Intentional subset: no network fetches, no sf/CRS, no public geom_polygon.

  Migration: none — additive

- 3fb062a: <!-- markdownlint-disable MD041 -->

  feat: coord_sf fixed-aspect maps for already-projected data (#809 phase 8)

  Add PortableSpec `{ type: "sf", ratio? }` reusing coord_fixed layout for geom_sf
  maps. Public helpers `coordSf` / `coord_sf`, builder `.coordSf()`, and
  `<CoordSf>`. No CRS reproject or graticules in v1.

  Migration: none — additive

- da5825e: <!-- markdownlint-disable MD041 -->

  # feat: geom_sf_label boxed SF labels (#809 phase 3)

  Add `geom_sf_label`: labels at `stat_sf_coordinates` representative points with
  a measured rounded background box. `color` is ink + box stroke; `fill` is the
  box background. Params: padding, radius, linewidth, size, anchor, dx/dy.

  Builder `.geomSfLabel()` and Svelte `<GeomSfLabel />`. GlyphsBatch optional box
  fields; SVG draws rect then text; hit uses box AABB. Shared path for future
  `geom_label` (#792).

  Migration: none — additive

- 962bf83: <!-- markdownlint-disable MD041 -->

  # feat: geom_sf_text + stat_sf_coordinates labels (#809 phase 2)

  Add `stat_sf_coordinates` (one representative (x,y) per GeoJSON feature) and
  `geom_sf_text` which defaults to that stat and draws `aes.label` at the point.
  Point as-is; MultiPoint/LineString vertex mean; Polygon exterior shoelace
  centroid; Multi* uses the first component only in v1.

  Builder `.geomSfText()` and Svelte `<GeomSfText />`. Requires `aes.label`;
  geometry still as JSON strings in a data column.

  Migration: none — additive

- 2154fe1: <!-- markdownlint-disable MD041 -->

  # feat: geom_sf portable GeoJSON geometries phase 1 (#809)

  Add `geom: "sf"` for already-projected GeoJSON Geometry values stored as JSON
  strings in a data column (default `geometry`). Point/LineString/Polygon and
  their Multi* variants expand to points, open paths, or closed filled rings.
  Interior rings emit a warning; GeometryCollection and mixed families error.

  Builder `.geomSf()` and Svelte `<GeomSf />`. No CRS / `coord_sf` in this phase.

  Migration: none — additive

- cb8ba46: <!-- markdownlint-disable MD041 -->

  feat: GeometryCollection expand for geom_sf (#809 phase 6)

  Flatten GeoJSON GeometryCollection (recursively) to leaf point/line/polygon
  geometries for draw and labels. Homogeneous collections render; mixed families
  still raise sf-geometry-mixed. Compatible with even-odd holes and Multi* labels.

  Migration: none — additive

- 5584a49: <!-- markdownlint-disable MD041 -->

  feat: multi-part SF labels via stat_sf_coordinates (#809 phase 5)

  MultiPoint / MultiLineString / MultiPolygon expand to one label per geometry
  part (exterior centroid / vertex mean). Duplicates feature aesthetics onto each
  part.

  Migration: <https://ggsvelte.sh/guide/statistics-positions#sf-text-labels-geom-sf-text>

- 757b3f5: <!-- markdownlint-disable MD041 -->

  feat: geom_sf polygon holes via even-odd rings (#809 phase 4)

  Interior GeoJSON rings are drawn as even-odd holes (SVG/canvas/hit-test).
  Removes the `sf-holes-ignored` warning. No CRS/coord_sf yet.

  Migration: none — additive

- 26cfa45: <!-- markdownlint-disable MD041 -->

  feat: public stat_sf as geom_sf default (#809 phase 7)

  Add `KNOWN_STATS` value `"sf"` (ggplot2 `stat_sf` geometry expand) as the
  default for `geom_sf`, and route expand through the normal non-identity stat
  path instead of a geom-only special case.

  `normalize()` rewrites legacy portable `stat: "identity"` on `geom_sf` to
  `stat: "sf"`; draw/hit behavior is unchanged. Canonical stamps use `"sf"`.

  Migration: none — additive

- 1bc9988: <!-- markdownlint-disable MD041 -->

  feat: geom_spoke origin + angle + radius segments (#810)

  Add ggplot2-style `spoke` geom: endpoints derived as
  `xend = x + radius·cos(angle)`, `yend = y + radius·sin(angle)` in data space
  (then the same position transform as x/y). Angle is radians. Reuses segment
  rendering. CHANNELS gain `angle` and `radius`; constants via `params.angle` /
  `params.radius` when not mapped. Continuous x/y required.

  Migration: none — additive

- f08091b: <!-- markdownlint-disable MD041 -->

  feat(#811): stat_ecdf empirical CDF + line curve step-hv

  Add `stat: "ecdf"` on line layers (y defaults to `{ stat: "ecdf" }`) with
  `params.pad` / `params.n`. Prefer `curve: "step-hv"` for right-continuous
  stairs (mid `step` is wrong for ECDFs). Finite-clamp pad (prepend xmin,0;
  ggplot2 uses ±Inf). Shared path-step helper for step-hv / step-vh / mid.

  Migration: none — additive

- dbb883b: <!-- markdownlint-disable MD041 -->

  feat: stat_ellipse bivariate normal confidence rings (#812)

  Add `stat: "ellipse"` on path layers (ggplot2 stat_ellipse, type "norm" only).
  Per-group mean + sample covariance → χ²-scaled ellipse perimeter; segments
  samples + closing duplicate for a closed path ring. Params: level (0.95),
  type ("norm"), segments (51 before close).

  Intentional subset: path-only; type norm only (not t/euclid).

  Migration: none — additive

- 985ae06: <!-- markdownlint-disable MD041 -->

  # feat: stat_unique first-wins aesthetic dedupe (#813)

  Add `stat: "unique"` for identity-capable geoms (point, line, path, text, col,
  area, rect, ribbon, rule, segment, errorbar). Drops duplicate rows on the
  combination of mapped aesthetic fields before drawing; first occurrence wins;
  panel-local.

  Not offered on bar/histogram/density/smooth/boxplot or tile/raster in this
  release.

  Migration: none — additive

- fb9a751: <!-- markdownlint-disable MD041 -->

  # feat: stat_manual portable named per-group transforms (#814)

  Add `stat: "manual"` on point, line, and path with required `params.fun`
  from a portable named registry (`first` | `last` | `mean` | `median` |
  `min` | `max` | `sum`). first/last keep one source row per aesthetic group;
  aggregate funs collapse each group to one synthetic row (x and y aggregated
  independently). No JS callbacks (PortableSpec only).

  Missing `fun` fails loud (`manual-fun-required`); unknown `fun` is schema
  `invalid-enum-value`.

  Migration: none — additive

- c0ba287: <!-- markdownlint-disable MD041 -->

  feat: stat_align shared continuous-x grid for stack (#815)

  Add `stat: "align"` on area and line layers. Union all finite x across groups,
  linearly interpolate each series onto that grid, and set y=0 outside a group's
  range so continuous-x stack/fill aligns.

  Area/Line use own stat unions (not shared IdentityOrUniqueStat).

  Migration: none — additive

- 05b0736: <!-- markdownlint-disable MD041 -->

  # feat: stat_connect named path joins for path/line (#816)

  Add `stat: "connect"` on path and line with `params.connection`
  (`hv` default, `vh`, `mid`, `linear`). Expands successive finite
  points into intermediate vertices so stepped/path displays do not
  rely on geom curve flags alone.

  Path uses data order; line expands after x-sort and skips post-stat
  x-sort so tied-x elbows stay intact. Custom connection matrices
  deferred.

  Migration: none — additive

- 623b9c1: <!-- markdownlint-disable MD041 -->

  # feat: stat_summary_bin continuous x binned y summary (#817)

  Add `stat: "summary_bin"` on point, line, and errorbar — bin continuous x with
  the same break rules as `stat_bin`, then summarize y per non-empty
  (group × bin) with the shared summary fun registry (default mean ± se).

  Emits `x` (bin center), `xmin`/`xmax`, and `y`/`ymin`/`ymax`. Empty bins are
  omitted. No weight channel, no summary_2d/hex in v1.

  Migration: none — additive

- 0c4919c: <!-- markdownlint-disable MD041 -->

  feat(#820): add `bw` / `ThemeBw` complete theme

  Print-friendly white panel, grey grid, and dark rectangular border matching
  the ggplot2 `theme_bw` complete-theme role (clean-room; not R source).
  Available as PortableSpec `theme: "bw"`, builder `.theme("bw")`, and
  `<ThemeBw />`.

  Migration: none — additive

- 769bcbf: # Add theme_linedraw (`linedraw` / ThemeLinedraw)

  Add `linedraw` theme (`theme: "linedraw"`, `<ThemeLinedraw />`) — white panel with black grid, ticks, and panel border for high-contrast line-art / B&W print chrome (#821).

  Migration: none — additive

- d6c72c8: <!-- markdownlint-disable MD041 -->

  feat(#823): add `test` / `ThemeTest` snapshot theme

  Pinned high-contrast complete theme for package tests and VR (ggplot2
  `theme_test` role, clean-room). Available as PortableSpec `theme: "test"`,
  builder `.theme("test")`, and `<ThemeTest />`. Not an alias of product themes.

  Migration: none — additive

- 1a4401d: # Add theme_grey / theme_gray aliases (`grey` / `gray`)

  Register `grey` and `gray` as first-class theme names that share the existing ggplot2 grey-panel token map (`theme: "grey"`, `theme: "gray"`, `<ThemeGrey />`, `<ThemeGray />`). UK/US spellings for ggplot2 `theme_grey` / `theme_gray` muscle memory (#824).

  Migration: none — additive

- 1876fc4: # Add ColorBrewer scale helpers (#825)

  - Palette tables (public ColorBrewer max-n hex) + scheme registration
  - `scale_*_brewer` (discrete), `scale_*_distiller` (continuous), `scale_*_fermenter` (binned)
  - color/colour/fill spellings + Svelte `<ScaleColorBrewer />` etc.
  - `palette` → `scheme`, `direction: -1` → `reverse: true`

  v1 palettes: Set1/2/3, Dark2, Paired, Accent; Blues/Greens/Reds/Oranges/Purples/Greys/YlOrRd/YlGnBu/BuPu; RdYlBu/RdBu/BrBG/Spectral/PuOr.

  Migration: none — additive

- 20b4ddb: <!-- markdownlint-disable MD041 -->

  feat(#828): scale_*_viridis_c/d/b named constructors

  ggplot2-style continuous, discrete, and binned viridis-family helpers for
  color/fill (plus colour aliases and Svelte shells). Discrete scales sample
  evenly across the ramp; `option` selects viridis/magma/plasma/inferno/cividis/turbo.

  Migration: none — additive

- dfbab7c: # Add size area / radius scale family (#830)

  - `sizeUnit`: `"area"` (default continuous), `"radius"` (linear), `"area_zero"` (zero→zero area)
  - Helpers: `scaleSizeArea` / `scaleSizeBinnedArea` / `scaleRadius` / `scaleSizeOrdinal` + snake aliases; bare `scale_size`
  - `maxSize` option on area helpers (default 6) when `range` is omitted
  - Svelte: `<ScaleSizeArea />`, `<ScaleSizeBinnedArea />`, `<ScaleRadius />`, `<ScaleSizeOrdinal />`
  - Range values may be 0 so zero-area bubbles are portable

  Migration: none — additive

- 52d05ee: # Add scale_x_time / scale_y_time time-of-day position scales (#831)

  - New `temporalKind: "time"` for time-of-day (distinct from date/datetime)
  - Helpers: `scaleXTime` / `scaleYTime` / `scale_x_time` / `scale_y_time` + builder methods
  - Portable numbers are **seconds since midnight** → epoch ms on 1970-01-01Z; Date values use UTC clock portion
  - Default axis labels use `%H:%M:%S`; tick intervals prefer hour/minute/second
  - Svelte: `<ScaleXTime />` / `<ScaleYTime />`

  Migration: none — additive

- 1f60f29: <!-- markdownlint-disable MD041 -->

  fix: humanize default axis and legend titles from field names (#961)

  When `labs` omits a channel, guide titles now use `humanizeFieldTitle` —
  camelCase/snake_case field names become sentence case (`bloomRefDate` →
  `Bloom ref date`). Single-token names (`year`, `Region`, `count`) stay as
  authored. Explicit `labs` values (including `""` to hide) are unchanged.

  Also exports `spaceFieldName` / `humanizeFieldTitle` from `@ggsvelte/core`;
  tooltip `<dt>` labels share the spacing helper.

  Migration: none — additive

  Default axis/legend titles for multi-word field names change from raw
  identifiers to sentence case (e.g. `bloomRefDate` → `Bloom ref date`). Set
  `labs` explicitly to keep a previous string.

### Patch Changes

- eeaa980: <!-- markdownlint-disable MD041 -->

  fix: leave modest integer tick labels ungrouped (#779)

  `defaultTickFormat` only applies thousands grouping when the tick step is
  at least 1000, so year-like domains (e.g. 800–2030) render `1000` instead of
  `1,000`. Huge-number axes keep commas. Authors can still force grouping with
  `labels: ",d"`.

  Migration: charts whose continuous tick step is under 1000 may lose commas
  on four-digit labels; use `labels: ",d"` (or `",.Nf"`) to restore grouping.

- 3388a69: # Scope interaction nearest-hits to the semantic viewport panel

  Faceted hover and point select can no longer seed another facet's candidate (#787).

- 5ad437b: # Add geom_abline slope/intercept reference lines

  Annotation-only `geom: "abline"` with `params.slope` (default 1) and `params.intercept` (default 0). Clips y = intercept + slope·x to continuous panel domains and emits a segment batch. Builder `.geomAbline()` and `<GeomAbline />` (#790).

- 93dd535: # Preserve geom_sf polygon holes under coord_transform (#809 phase 9)

  `projectPathBatch` now projects each even-odd ring independently, remaps
  `ringStarts` after tessellation, and keeps `fillRule: "evenodd"`. Multi-ring
  compounds with any invalid vertex still drop whole. Replaces the #941 stopgap
  that stripped interior rings under active projectors.

- be9687f: # Add theme_void / ThemeVoid chrome-free theme

  Add `theme: "void"` / `<ThemeVoid />` (ggplot2 theme_void) — no axes, grid, or panel chrome for maps and pure-mark composition (#822).

  New theme tokens `labelsX` / `labelsY` gate axis tick labels (and layout margin) so void can suppress text without changing tick-mark behavior on existing themes.

- 6ff72f5: # Add scale_*_gradient / gradient2 / gradientn helpers

  ggplot2-shaped continuous colour constructors for color and fill: two-stop `gradient`, three-stop diverging `gradient2`, and n-stop `gradientn` (colours/colors/values). Map onto sequential scales with explicit range (#826). No asymmetric `midpoint` domain remapping in v1.

- 8114eb2: # Add scale_*_steps / steps2 / stepsn helpers

  ggplot2-shaped binned continuous colour constructors for color and fill: two-stop `steps`, three-stop diverging `steps2`, and n-stop `stepsn`. Map onto `type: "binned"` with explicit hex range (#827). No midpoint domain remapping in v1.

- 8f75eb3: # Add scale_*_hue / grey / gray / ordinal discrete colour helpers

  Register portable schemes `hue`, `grey`, and `gray`, plus ggplot2-shaped constructors for color and fill. Custom hue h/c/l or grey start/end bake a 10-stop range; defaults use named schemes. `scale_*_ordinal` aliases discrete (#829).

- 0c12fcb: # Add bare scale_alpha / scale_linewidth and ordinal style aliases (#832)

  ggplot2 ergonomics for style scales:

  - Bare `scale_alpha` / `scale_linewidth` → continuous helpers
  - `scale_alpha_ordinal` / `scale_linewidth_ordinal` / `scale_shape_ordinal` (and camelCase peers) → existing discrete helpers (`type: "ordinal"`)
  - Svelte re-exports: `<ScaleAlphaOrdinal />`, `<ScaleLinewidthOrdinal />`, `<ScaleShapeOrdinal />` (same shells as Discrete)

  Deferred: `scale_shape_continuous` / `scale_linetype_continuous` (ggplot2 warns/errors).

  Migration: none — additive

- 0e8dbda: <!-- markdownlint-disable MD041 -->

  fix: bin-edge lineage replays the stat's own cut (#905)

  `stat_bin` and `stat_summary_bin` cut rows on ggplot2's **fuzzed** break grid
  but emitted only the exact edges, so interaction lineage — which re-derived
  membership from those edges — disagreed with the stat for any value inside the
  fuzz band around an interior break. A hovered bin could report a row that never
  contributed to it while omitting one that did.

  The binning stats now carry the cut they performed (fuzzed grid, closed side,
  and per-row bin index), and both lineage consumers replay it, so represented
  rows always match the rows the stat consumed.

  Migration: none — interaction lineage only

- f6eb71a: <!-- markdownlint-disable MD041 -->

  fix: warn when an after_stat color/fill mapping is ignored (#915)

  An `{ stat }` mapping on `color`/`fill` was accepted for every geom but only
  `density_2d` / `density_2d_filled` ever resolve one into colour values, so
  elsewhere it was dropped without a diagnostic. Those cases now emit a
  `stat-channel-unsupported` warning naming the stat and the requested column.

  This is a warning rather than an error: the layer still renders exactly as
  before, and after-stat colour is a mapping we intend to support more widely
  (tracked separately).

  Migration: none — diagnostic only

- fac1f70: <!-- markdownlint-disable MD041 -->

  fix: resolve polygon-ring hits to their own frame row (#916)

  Hits on closed filled rings (`geom_density_2d_filled`, `geom_polygon`,
  `geom_sf`) resolved through the x-sorted 2×N band reconstruction whenever no
  coord transform was active, so a vertex could report a neighbouring ring's
  row — and with it the wrong `after_stat(level)` / `after_stat(density)`.
  Candidate resolution now prefers the exact per-vertex rows the geometry already
  emits (`closedFrameRows`) for every closed path, not only after coord
  projection.

  Migration: none — hit resolution only

- 57d6688: <!-- markdownlint-disable MD041 -->

  fix: trim canvas-scatter showcase so VR smoke stays under budget (#926)

  Reduce the gallery specimen from 10k to 2.5k marks (still above
  `CANVAS_AUTO_THRESHOLD`) so Playwright VR/gallery capture finish without a
  180s timeout mask. Wall time under headless Chromium scaled roughly with mark
  count (~156s at 10k → ~42s at 2.5k).

  Migration: none — docs/example display density only; no public API change.

- bbbcbd6: <!-- markdownlint-disable MD041 -->

  fix: keep binned legend bin edges distinguishable (#955)

  Default binned colour and numeric-style legends formatted edges with axis
  `tickStep(domain, 5)` precision, so fractional bins on a small domain (e.g.
  0–4 over 5 bins) could collapse adjacent edges to the same label and emit
  degenerate ranges like `"2–2"`. Labels now derive decimals from the minimum
  adjacent bin width so distinct edges stay distinct; integer-edge legends and
  explicit `labels` formats are unchanged.

  Migration: none — display-only for affected fractional-bin legends

- 36ef799: <!-- markdownlint-disable MD041 -->

  fix: use one consistent format for default temporal tick labels (#962)

  Default (no `dateLabels`) tick sequences no longer mix full dates with bare
  day numbers, or months with/without years, on the same axis. Visible labels
  are chosen from the whole sequence span (`Mon d`, or `Mon d, yyyy` when the
  span crosses years; months/quarters/hours follow the same span-uniform rule).
  Explicit `dateLabels` and standalone `fullLabel` values are unchanged.

  Migration: none — display-only for default temporal tick abbreviations.

- Updated dependencies [3ec23b0]
- Updated dependencies [c2e3856]
- Updated dependencies [5ad437b]
- Updated dependencies [f2c0997]
- Updated dependencies [e90a228]
- Updated dependencies [38af6a8]
- Updated dependencies [cac7d43]
- Updated dependencies [a89cc93]
- Updated dependencies [f0f379c]
- Updated dependencies [40a43f9]
- Updated dependencies [158576b]
- Updated dependencies [a832c75]
- Updated dependencies [c11861d]
- Updated dependencies [b90e651]
- Updated dependencies [ccbb798]
- Updated dependencies [7f89e9c]
- Updated dependencies [78fef28]
- Updated dependencies [0ab78a4]
- Updated dependencies [a120bed]
- Updated dependencies [3fb062a]
- Updated dependencies [da5825e]
- Updated dependencies [962bf83]
- Updated dependencies [2154fe1]
- Updated dependencies [cb8ba46]
- Updated dependencies [5584a49]
- Updated dependencies [757b3f5]
- Updated dependencies [26cfa45]
- Updated dependencies [1bc9988]
- Updated dependencies [f08091b]
- Updated dependencies [dbb883b]
- Updated dependencies [985ae06]
- Updated dependencies [fb9a751]
- Updated dependencies [c0ba287]
- Updated dependencies [05b0736]
- Updated dependencies [623b9c1]
- Updated dependencies [f9690fd]
- Updated dependencies [0c4919c]
- Updated dependencies [769bcbf]
- Updated dependencies [be9687f]
- Updated dependencies [d6c72c8]
- Updated dependencies [1a4401d]
- Updated dependencies [1876fc4]
- Updated dependencies [6ff72f5]
- Updated dependencies [8114eb2]
- Updated dependencies [20b4ddb]
- Updated dependencies [8f75eb3]
- Updated dependencies [dfbab7c]
- Updated dependencies [52d05ee]
- Updated dependencies [0c12fcb]
- Updated dependencies [4771f3e]
- Updated dependencies [57d6688]
- Updated dependencies [1f60f29]
- Updated dependencies [4428488]
  - @ggsvelte/spec@0.12.0

## 0.11.1

### Patch Changes

- 92564eb: <!-- markdownlint-disable MD041 -->

  fix(#770): prefer exact hits over path x-snap under inspect auto

  Under `inspect` auto mode, `CandidateStore.nearest` no longer lets
  path/smooth axis-snap distance beat co-layered point ring hits. Exact-mode
  geometric hits win first; pure x/y snap still applies when nothing exact is
  under the pointer (line-only charts unchanged). Explicit `mode: "x"|"y"|"xy"`
  is unchanged.

  Migration: none. Scatter + smooth with boolean/`auto` inspect now focuses
  points on hover instead of the trend line's full-panel vertical crosshair.
  - @ggsvelte/spec@0.11.1

## 0.11.0

### Patch Changes

- 846ee50: <!-- markdownlint-disable MD041 -->

  fix: boxplot default width matches ggplot2 and caps few-category slabs

  Use ggplot2's 0.75 band-step fraction (not bar's 0.9) and, when `width` is
  omitted, cap boxes at 15% of panel width so 2–3 category charts stay
  distribution-shaped (#653). Explicit `params.width` still uses the uncapped
  fraction.

  Migration: none for callers who set `width`. Default-only plots with few
  categories render narrower boxes.

- 56b1b09: <!-- markdownlint-disable MD041 -->

  Fix interaction on plots where a layer carries its own `data`. Candidate value
  resolution looked every mapped field up in the plot's source table, so hovering
  a chart whose band or annotation layer had its own columns threw
  `ColumnTable: unknown field "..."`. Row ids are global across sources, so the
  owning table is now resolved from the row.

  Migration: none — additive

- 0f39d55: <!-- markdownlint-disable MD041 -->

  fix: overlaid density fills composite independently through alpha

  Expand constant area/density alpha onto per-subpath alphas when a closed
  batch has multiple groups. SVG group opacity was compositing opaque sibling
  fills into an offscreen buffer first, so translucent overlaid densities
  still occluded each other in the overlap region.

  Migration: none — same author-facing alpha; only the render packing changes.

- 87411a3: <!-- markdownlint-disable MD041 -->

  fix: quieter point inspection and readable axis/tooltip chrome

  - Points and text auto-inspect as `exact` (hover ring only), not full `xy`
    crosshair grouping — axis modes remain opt-in (`mode: "x"|"y"|"xy"`).
  - Default tooltips omit the shared axis field under `x`/`y` mode and humanize
    camelCase column names for `<dt>` labels.
  - Raise light/minimal-family `axisTextSize` (8.8 → 12), base `axisTitleSize`
    (9 → 11.5), and reduce default tooltip font size (16 → 12.5) so tick labels
    are readable next to titles and tooltips.

  Migration: none for most plots. If you relied on `inspect: true` / auto mode
  drawing a full crosshair on scatter points, set `inspect={{ mode: "xy" }}`
  (or `"x"` / `"y"`) explicitly. Visual baselines for light-theme smoke shots
  refresh with the larger axis type.

- be64829: <!-- markdownlint-disable MD041 -->

  Fix candidate grouping on all-identity plots where layers carry their own
  `data`. The source-backed strategy derived grouping from the plot's table, so a
  layer with its own columns threw `deriveGroups: unknown field "..."` as soon as
  candidates were resolved — and where it happened not to throw, it indexed a
  plot-length array with a global row id and silently collapsed those rows into
  one group. Grouping is now derived per owning table and indexed locally, the
  same way value reads already were.

  Migration: none — a plot that previously threw now renders, and per-layer series
  grouping is correct where it was collapsed.

- Updated dependencies [846ee50]
  - @ggsvelte/spec@0.11.0

## 0.10.2

### Patch Changes

- fb100fd: <!-- markdownlint-disable MD041 -->

  fix: finish semantic viewport encapsulation for zoom + bounds edit

  Add `normalizedSpan` and `axisEditModel` on the model-owned semantic
  viewport so zoom degeneracy guards and interval bounds editing no longer
  reconstruct pixel normalization, axis reversal, or band slicing from raw
  `PositionScale` details.

  Migration: none for plot authors. Interaction callers that previously
  read `model.scales` for bounds-edit math should use
  `viewport.panel(id).axisEditModel(axis)` and `panel.normalizedSpan(rect)`.

- 0fafeb3: # One mark-paint resolver for three serializers

  Consolidate point/path paint style resolution (shapes, dash, stroke-null) into one `mark-paint` module shared by the SVG, canvas, and Svelte serializers.

  Migration: none — additive public helpers; renderers keep the same visual output.

- 288eaad: # Narrow LayerFrame into core + per-geom payloads

  Nest bin/dodge/smooth/box behind optional payloads so geometry modules own
  their extras, and introduce FinalizedLayerFrame so post-assembly candidate
  construction reads non-null lineage at the type level instead of a runtime
  null throw on every call.
  - @ggsvelte/spec@0.10.2

## 0.10.1

### Patch Changes

- 2b31212: <!-- markdownlint-disable MD041 -->

  fix: band x-label ladder prefers wrap / −45° over −90°+truncate (#634)

  Auto categorical labels now (1) try balanced ≤2-line wraps when greedy
  needs more lines, (2) check wrap collisions on top-aligned line planes
  matching the renderer, and (3) pick −45° vs −90° from parallel-baseline
  text clearance instead of AABB-vs-column false positives.

  Migration: none — auto layout quality only; author guide pins unchanged

- 4a31bf1: <!-- markdownlint-disable MD041 -->

  fix: wrap-then−45° hybrid band labels when plain wrap fails (#637)

  Auto categorical labels that cannot wrap now balance multi-word text onto
  ≤2 shorter lines and rotate at −45° before full-string −45°/−90° + truncate.
  Svelte and SVG renderers draw multi-line end-anchored rotated ticks.

  Migration: none — auto layout quality only; author guide pins unchanged
  - @ggsvelte/spec@0.10.1

## 0.10.0

### Minor Changes

- 69415d9: <!-- markdownlint-disable MD041 -->

  feat: portable within-mark gradients and bounded glow (#591)

  Add a closed JSON-serializable paint vocabulary on compatible geom params
  (`fillPaint`, `strokePaint`, `glow`) with deterministic linear/radial gradients,
  ordered hex color stops, required solid fallbacks, and bounded glow radii.

  Migration: none — additive

### Patch Changes

- 5d04e1f: <!-- markdownlint-disable MD041 -->

  fix: remaining multi-table edges after per-layer DataRef

  Binned axes and fixed histogram bin ranges read each layer filtered table;
  transform diagnostics count filtered (not unfiltered) rows; scale validation
  keeps per-layer field evidence; boxplot outlier lineage is not double-remapped
  under facets; Svelte identity epochs fingerprint geom-child data props.

  Migration: none — corrects multi-table behavior under per-layer data

- 7e3b717: <!-- markdownlint-disable MD041 -->

  Add a model-owned semantic viewport for panel lookup, pixel/domain inversion,
  domain projection, categorical identity resolution, and interval candidate
  queries. Route Svelte interval selection, precise bounds, inspection panel
  lookup, and brush zoom through that shared coordinate boundary.

- af2efc2: <!-- markdownlint-disable MD041 -->

  fix: cap and clip rotated left/right facet strip labels to panel height

  Long side-strip labels no longer paint into neighboring multi-row panels.
  Labels truncate with ellipsis to the panel-height advance budget; SVG/Svelte
  strip chrome clips to the strip band as defense in depth. Strip band width
  is remeasured against that vertical budget.

- 38683bc: <!-- markdownlint-disable MD041 -->

  fix: ribbon temporal preflight, band measure drop, outline focus mute

  - Preflight xmin/xmax only for rect/ribbon (not unused point mappings)
  - Drop ribbon rows when measure projection is non-finite (band measure axes)
  - Mirror fill focus masks onto presentation-only ribbon outline batches

- 59232e8: <!-- markdownlint-disable MD041 -->

  fix: segment endpoint grouping, binned extent, auto-hit, validation

  - Exclude xend/yend from default discrete grouping
  - Gate binned-axis endpoint fields to segment layers only
  - Preserve geometry-based auto hit mode for geom segment
  - Reject non-field segment endpoint mappings at validate time

- 92e7049: <!-- markdownlint-disable MD041 -->

  fix: multi-table DataRef post-merge edges from #603

  - Seed named table cache from plot-level named data
  - Deduplicate plot+layer named refs in validation maxRows
  - Snapshot data on builder .layer()
  - Unify binned style binExtent across layers
  - Gate legend rowFilters to layers that map the scale field
  - Skip globalSourceRows retention on annotation frames

- Updated dependencies [69415d9]
- Updated dependencies [5d04e1f]
- Updated dependencies [127e3fc]
- Updated dependencies [59232e8]
- Updated dependencies [92e7049]
- Updated dependencies [ae74d06]
  - @ggsvelte/spec@0.10.0

## 0.9.0

### Minor Changes

- e45a6a5: # Facet value order, labels, and strip position

  Extend facet field configuration with JSON-serializable options for closed panel order, display labels, and strip placement (issue #590).

  - `facet.wrap|rows|cols.levels` — closed explicit panel order (empty panels for missing levels; unknown data values diagnosed and excluded)
  - `facet.wrap|rows|cols.labels` — display-label map (identity keys stay semantic)
  - `facet.strip.position` — `top` (default) | `bottom` | `left` | `right`; left/right bands are measured and reserved in layout
  - `facet.strip.show` — set `false` to hide strip chrome when labels are authored elsewhere

  Migration: none — additive

  Defaults preserve ascending sort and top strips.

- 463adcf: # Fixed-aspect coordinates

  Add strict `coordFixed`/`coord_fixed`/`coordEqual` authoring and fit exact physical data-unit ratios inside responsive chart chrome. Fixed-scale facets keep equal panels, free positional facets fail early, theme-owned letterbox gutters render consistently across Core and Svelte, and constrained layouts preserve ratio with an explicit degraded diagnostic.

  Migration: <https://ggsvelte.sh/guide/upgrading#0-8-to-0-9>

  Replace outer-wrapper CSS aspect-ratio workarounds with `coord={coordFixed()}`. Fixed coordinates now reject free positional facet scales; use fixed facets or remove the fixed coordinate.

- 6179954: <!-- markdownlint-disable MD041 -->

  feat: add geom segment for finite two-endpoint lines (x,y → xend,yend)

  Migration: none — additive

- f8723b4: <!-- markdownlint-disable MD041 -->

  feat: optional per-layer `data` (DataRef) with multi-table pipeline support

  Migration: none — additive

  Layers may supply their own `{values}` / `{columns}` / `{name}` data; when
  omitted they inherit plot-level data. Shared scales train over the union of
  layer tables, facets replicate annotation layers that omit facet fields, and
  `model.row()` resolves global multi-table source ids. Builder and declaration
  geom sugar accept layer `data` as well.

### Patch Changes

- 29f05e4: <!-- markdownlint-disable MD041 -->

  fix(core): union facet panel keys across complete per-layer DataRef sources

  When several layer-local tables each carry the facet fields but different
  levels, facet layout no longer stops at the first complete table. Panel keys
  are the union of every complete source so later layers cannot introduce
  orphaned levels.

  Migration: none — corrects multi-table facet layout under per-layer data

- Updated dependencies [e45a6a5]
- Updated dependencies [463adcf]
- Updated dependencies [6179954]
- Updated dependencies [f8723b4]
- Updated dependencies [fd28b89]
  - @ggsvelte/spec@0.9.0

## 0.8.0

### Minor Changes

- 43e05b8: # Complete mapped style aesthetics

  Add complete mapped size, linewidth, alpha, shape, and linetype scale plumbing across strict authoring helpers, grouping, stats, SVG/Canvas/SSR rendering, style-aware legends, inspection, and hit testing.

  Discrete and binned style mappings now participate in implicit grouping. Review layered path geoms and add an explicit `group` mapping where style categories are descriptive rather than structural. Mapped `alpha` is the complete opacity aesthetic rather than a value multiplied by a scalar geom `alpha`; set the scale range to bound mapped opacity.

  Migration: <https://ggsvelte.sh/guide/upgrading#0-7-to-0-8>

- afaaeeb: <!-- markdownlint-disable MD041 -->

  feat: add geom ribbon for precomputed interval bands (x+ymin+ymax or y+xmin+xmax)

  Migration: none — additive

- fcc8ad0: # Responsive guide presentation

  Add strict scale-local and top-level guide APIs, responsive right/bottom guide layout, semantically safe discrete-guide merging, guide theme roles, and merged legend interactions.

  Migration: <https://ggsvelte.sh/guide/upgrading#0-7-to-0-8>

- 737ca85: # Add geom rect, tile, and raster to PortableSpec and all renderers

  Migration: none — additive

  - `rect` maps arbitrary regions with `xmin`/`xmax`/`ymin`/`ymax`
  - `tile` draws center-sized cells (band or continuous) with optional width/height
  - `raster` draws equal-cell dense grids with fill and no per-cell stroke
  - Builder: `geomRect` / `geomTile` / `geomRaster`; Svelte: `<GeomRect>` / `<GeomTile>` / `<GeomRaster>`
  - Mapped color outlines use `strokes[]` on rect batches; tile/raster use center candidate anchors

### Patch Changes

- 2efb5b2: <!-- markdownlint-disable MD041 -->

  refactor: split style scale resolver into collect, discrete, numeric, and finite modules

- Updated dependencies [43e05b8]
- Updated dependencies [afaaeeb]
- Updated dependencies [fcc8ad0]
- Updated dependencies [737ca85]
  - @ggsvelte/spec@0.8.0

## 0.7.1

### Patch Changes

- 42b031a: <!-- markdownlint-disable MD041 -->

  perf: O(K) band thinning overlap after one pos-sort

  Rotated band label thinning sorts projections once per angle then reuses the
  sorted list (filter by every-k). neighbourOverlap accepts alreadySorted for
  temporal re-checks.

- c4d6b6c: <!-- markdownlint-disable MD041 -->

  perf: O(K·D)→O(K+D) band break domainIndex via encodeKey map

  Explicit band scale breaks resolve domain indices with a first-occurrence
  `encodeKey` map (trainBand identity), including signed zero and typed 1/"1".
  Band break lists are also deduped in O(K) in layoutDomain.

- bbe65c7: <!-- markdownlint-disable MD041 -->

  feat: author `scales.*.guide` pins for band axis label layout

  Optional `{ mode, angle, wrap }` on position scales locks categorical label
  presentation (single / wrap / rotate / off) instead of auto-escalation.
  Advisories now point at `scales.x.guide` as the howToOverride surface.

- dc6c3fe: <!-- markdownlint-disable MD041 -->

  perf: one measureWidth per rotated band tick for height and overhang

  Rotated categorical axes measure each labeled tick once and reuse the width
  for both label-band height and end-anchored overhang.

- 7181580: <!-- markdownlint-disable MD041 -->

  perf: reuse band-axis wrap lines and widths on emit

  Wrapped categorical axes wrap and measure each label once, then reuse the
  cached lines/widths for overlap, side reserve, and tick emission.

- 7f38860: <!-- markdownlint-disable MD041 -->

  perf: Θ(R·B)→Θ(R) binned rect edges via xBinId

  Identity/count bar-col geometry on `type: "binned"` recovers bin edges from the
  stable integer `xBinId` (frame construction) instead of per-row
  `centers.findIndex` scans (B ≤ MAX_BINNED_BREAKS).

- b349179: <!-- markdownlint-disable MD041 -->

  refactor: extract candidate nearest-nav helpers

  Move closestOrthInRange / directionalNearestInOrder / panelRangeInOrder into
  candidate-geometry-nearest.ts. Re-exports keep existing import paths working.

- f66f44b: <!-- markdownlint-disable MD041 -->

  perf: O(C·n)→O(n) canvas point subset color batching

  Masked multi-color point draws bucket included indices by global first-seen
  color in one pass instead of re-scanning the batch for each of up to 64 colors.

- 1fa684e: <!-- markdownlint-disable MD041 -->

  fix: closed ribbons map coord semantic indices via emitted frame rows

  Area/density/smooth closed bands attach `closedFrameRows` for each
  pre-projection vertex so candidate frame-row resolve survives non-finite edge
  filtering under `coordTransform`.

- c422da0: <!-- markdownlint-disable MD041 -->

  refactor: split candidate spatial shortlist indexes from geometry refine

- a2c8da0: <!-- markdownlint-disable MD041 -->

  refactor: split non-position color families into manual, identity, and binned modules

- 94fdbec: <!-- markdownlint-disable MD041 -->

  refactor: split scale training into continuous, band, and color modules

- 6261ee1: <!-- markdownlint-disable MD041 -->

  refactor: extract bin break grids and co-locate stats R-parity suites

- f1b4a3d: <!-- markdownlint-disable MD041 -->

  refactor: split temporal preflight into field, annotation, and shared modules

- 8b9e95d: <!-- markdownlint-disable MD041 -->

  perf: prealloc typed buffers for errorbar segment emit

  Errorbars fill Float32Array/Uint32Array sized to 3 segments per row;
  dense reuses capacity-n buffers, sparse slices — no number[] +
  Float32Array.from double-copy.

- d591a18: <!-- markdownlint-disable MD041 -->

  perf: prealloc typed buffers for geom_text glyphs emit

  emitGlyphRows sizes Float32/Uint32 buffers to frame.n (like points/rects)
  and compacts only when marks are dropped — no number[] + Float32Array.from.

- 774f6de: <!-- markdownlint-disable MD041 -->

  perf: deriveGroups groupCount from Map size (no Math.max spread)

  Explicit and derived grouping return groupCount as the canonical Map size
  after the O(R) pass, avoiding a second full-array Math.max(...groups) that
  can RangeError on large row counts.

- ddc3cd8: <!-- markdownlint-disable MD041 -->

  refactor: modularize identity candidate datum resolver

  Split locate, series, and shared types out of datum.ts; keep a thin factory
  plus lineage/attribute assembly. Public re-exports preserve test import paths.

- dbdec68: <!-- markdownlint-disable MD041 -->

  perf: O(L)→O(log L) legend label measures via shared truncateToFit

  Discrete and steps legend entries truncate with binary-search keep length
  (same helper as axes/band guides), not a reverse linear measure scan.

- 80905dd: <!-- markdownlint-disable MD041 -->

  perf: O(R) band path x-sort keys (not per-comparator indexOf)

  line/area/smooth group sorts materialize band domain ranks once, then
  compare O(1); continuous x still sorts on `xNumeric` directly.

- 616bcc6: <!-- markdownlint-disable MD041 -->

  fix: geom_col/bar hover uses relative de-emphasis instead of a point ring

  Rect mark inspection no longer draws a circle hover/selection ring at the bar
  anchor. Sibling bars de-emphasize via interaction masks (including keyless
  charts via seed primitive focus). Point-like geoms keep circle chrome.

- 328ac7d: <!-- markdownlint-disable MD041 -->

  perf: prealloc rect emit buffers; single-pass grid major/minor split

  `emitRectRows` writes into preallocated Float32Array/Uint32Array (dense no-copy;
  sparse compact). Scene panel grid positions collect major/minor in one tick pass.

- 5cebbab: <!-- markdownlint-disable MD041 -->

  perf: unique-first resolution() O(R+U log U) for jitter/errorbar/bar width

  `resolution()` dedupes finite values before sorting so multiset columns cost
  O(R + U log U). Continuous geom_col bar width reuses the helper (gap 0 → 1).

- eeffbb6: <!-- markdownlint-disable MD041 -->

  perf: prealloc typed buffers for rule segment emit

  Data and annotation rule segments fill Float32Array/Uint32Array sized to
  max mark count; dense reuses buffers, sparse compact slices — no number[]

  - Float32Array.from double-copy.

- b278811: <!-- markdownlint-disable MD041 -->

  perf: O(1) summary/boxplot group×x lineage resolve via finite-y prefilter

  Build-time group×x buckets for summary/boxplot now store only finite-y source
  rows (with empty buckets when every y is non-finite), so candidate resolve
  returns the shared frozen array without per-mark y re-filtering or full-group
  clones. Count buckets are unchanged.

- 1428eb2: <!-- markdownlint-disable MD041 -->

  perf: skip per-group sort in stat_summary mean_se path

  `statSummary` only sorts (group,x) buckets when median is requested. Default
  mean_se and min/max/sum stay O(n) per combination.

- eeb5ce0: <!-- markdownlint-disable MD041 -->

  perf: O(P·B)→O(P+B) SVG panel batch routing via shared groupBatchesByPanel

  Faceted pure-SVG renders no longer re-scan every geometry batch for each panel.
  `groupBatchesByPanel` (issue #185) is pure and shared with the canvas stratum path.

- 4e4ec5b: <!-- markdownlint-disable MD041 -->

  perf: O(log L) ellipsis truncation via shared binary search

  `truncateToFit` binary-searches keep length (O(log L) measureWidth) and is
  shared by continuous layout and band-axis planners.

- 1f94c1c: <!-- markdownlint-disable MD041 -->

  fix: train uncensored natural baseline when scale domain pins censor

  `runPipeline` with `baselineScales` and explicit x/y domains now trains
  baseline domains from a second prepare/train pass without domain pins, so
  zoom-out references match full data extent (Svelte double-pass parity).

- Updated dependencies [bbe65c7]
- Updated dependencies [4e5b875]
- Updated dependencies [3f16ec8]
- Updated dependencies [e6d5f6f]
- Updated dependencies [72b01ee]
- Updated dependencies [6afccdc]
- Updated dependencies [c4f91d0]
- Updated dependencies [29f0565]
- Updated dependencies [1fed2f3]
- Updated dependencies [9a366cf]
- Updated dependencies [ec7f21b]
- Updated dependencies [a54932c]
- Updated dependencies [d1f69cb]
- Updated dependencies [9affbb6]
- Updated dependencies [571721f]
- Updated dependencies [f5a8919]
- Updated dependencies [09e6954]
- Updated dependencies [3231dc7]
  - @ggsvelte/spec@0.7.1

## 0.7.0

### Minor Changes

- ff4ad4c: # Generic color and fill scale families

  Add complete color/fill scale families with binding-identical color/colour helpers, transformed and temporal ramps, deterministic binned colorsteps, manual and identity mappings, explicit NA/unknown policies, and serializable discrete/colorbar/colorsteps GuidePlans.

  `RenderModel.guidePlans` is now a union: narrow on `plan.type === "axis"` before reading axis-only fields. Explicit continuous color domains censor out-of-domain values by default; set `oob: "squish"` to clamp. See the [0.6 to 0.7 migration guide](https://ggsvelte.sh/guide/upgrading#0-6-to-0-7).

  Migration: <https://ggsvelte.sh/guide/upgrading#0-6-to-0-7>

### Patch Changes

- c44f6bc: <!-- markdownlint-disable MD041 -->

  Measured categorical (band) x-axis label layout. Long `geom_col`/`geom_bar` category labels now wrap onto two lines, then rotate (−45°/−90°), instead of overlapping each other and the axis title — every bar keeps its label. When rotation still can't fit, labels truncate with the full text on the tick `<title>`, and a diagnostic suggests `coord_flip` for horizontal bars. The planner never auto-flips the chart and never thins a low-cardinality axis; vertical (coord_flip) categorical axes keep their existing behavior.

- Updated dependencies [c44f6bc]
- Updated dependencies [ff4ad4c]
  - @ggsvelte/spec@0.7.0

## 0.6.0

### Minor Changes

- 82b3a4d: # Pre-stat position transforms and positional scale families

  Add canonical identity, log10, and square-root position transforms; continuous and binned scale helpers with ggplot2 aliases; source-limit OOB policies; transformed-space stats/positions; semantic guides and interaction inversion; binned count/stack/dodge identities; and default 5% non-temporal expansion.

  Migration: <https://ggsvelte.sh/guide/upgrading#0-5-to-0-6>

  Authored `type: "log"` now canonicalizes to `{ type: "linear", transform: "log10" }` and runs before statistics. Pinned domains censor before stats by default, position and numeric-bin parameters use transformed-space units, and trained/guide/interaction contracts report family `linear` plus `transform`. Use `expand: { mult: 0, add: 0 }` for flush bounds.

- 6b8f64b: # Post-stat coordinate transforms and curved topology

  Add canonical `coordTransform`/`coord_transform` APIs for independent identity, log10, and square-root coordinate projection after statistics; semantic coordinate limits and reversal; optional panel clipping; projected axes/grids; adaptive path and segment tessellation; and coordinate-before-scale interaction inversion.

  Migration: none — additive

  Coordinate transforms are intentionally distinct from scale transforms: use `scaleXLog10()` when statistics should consume log-space values, and `coordTransform({ x: "log10" })` when statistics should remain in scale space and only final geometry should be projected.

### Patch Changes

- b08c930: <!-- markdownlint-disable MD041 -->

  Split the canvas DOM paint path into concern-scoped modules (DPR/color helpers, mark drawers, stratum routing) with the published `@ggsvelte/core/dom` barrel and paint behavior unchanged.

- ed09958: <!-- markdownlint-disable MD041 -->

  Point package homepages and runtime diagnostic guidance at the canonical `https://ggsvelte.sh` documentation origin after the hosting cutover.

- Updated dependencies [82b3a4d]
- Updated dependencies [6b8f64b]
- Updated dependencies [cd7457c]
- Updated dependencies [ed09958]
  - @ggsvelte/spec@0.6.0

## 0.5.1

### Patch Changes

- 85f5b5a: <!-- markdownlint-disable MD041 -->

  Map scale-diagnostic severity onto the CLI stderr `kind` field 1:1 so error-severity diagnostics emit `kind: "error"` instead of being demoted to `warning`.

- Updated dependencies [85f5b5a]
  - @ggsvelte/spec@0.5.1

## 0.5.0

### Minor Changes

- 78c1942: # Temporal guide plans

  Add measured temporal axis plans with calendar-aligned automatic breaks, contextual and complete labels, explicit interval/minor-break controls, locale/timezone formatting, stable diagnostics, and per-panel `RenderModel.guidePlans` inspection.

  Migration: none — additive

### Patch Changes

- 087a4b1: <!-- markdownlint-disable MD041 -->

  Point published package metadata at the live documentation site and identify each package's monorepo directory.

- Updated dependencies [78c1942]
- Updated dependencies [087a4b1]
  - @ggsvelte/spec@0.5.0

## 0.4.0

### Minor Changes

- cfafdd1: # Temporal scale semantics

  Add strict, value-driven date and datetime scales across PortableSpec, fluent builder, and Svelte authoring. Raw four-digit year strings now infer a proportional UTC calendar axis after whole-column validation; ambiguous date orders and identifier-like values remain discrete until explicitly configured.

  Add deterministic named, exact-format, epoch, timezone, and DST-disambiguation parsers; parser-keyed immutable table views; structured scale decisions and diagnostics; ggplot2-style scale aliases; and lubridate-style authoring helpers. Preserve original source values for interactions while using semantic epoch values before stats, positions, scale training, and rendering.

  Migration: <https://ggsvelte.sh/guide/temporal-scales>

  If a four-digit string field is an identifier rather than a calendar year, set the position scale to `type: "band"`, call `scaleXDiscrete()` / `scaleYDiscrete()`, or use the equivalent snake_case alias. Ambiguous DMY/MDY input now requires an explicit parser such as `parse: "dmy"` or `parse: "mdy"`.

### Patch Changes

- 32c207a: # CLI reference parity

  Keep renderer CLI parsing, help output, and generated reference metadata backed by one option definition.

- Updated dependencies [cfafdd1]
  - @ggsvelte/spec@0.4.0

## 0.3.1

### Patch Changes

- 8b7d672: # Report the installed CLI version

  Add the `ggsvelte-render --version` runner contract while preserving SVG-only stdout and JSON Lines diagnostics for render commands.

- 437ff12: # Enforce theme and palette compatibility

  Reject named color schemes that do not match their ordinal or sequential scale type, and reject unsupported custom color syntax before rendering. When `type` is omitted, a named scheme now selects its ordinal or sequential family instead of being silently ignored or misused. Custom ranges accept `#rgb` and `#rrggbb`; three-digit stops normalize to lowercase six-digit hex so sequential interpolation cannot emit malformed colors.

  Migration: replace categorical schemes on sequential scales with `viridis` or a custom hex range; replace `viridis` on ordinal scales with a categorical scheme or custom hex range. Replace named or functional CSS colors in `scales.color.range` and `scales.fill.range` with equivalent `#rgb` or `#rrggbb` values.

- Updated dependencies [2b2f55c]
- Updated dependencies [437ff12]
  - @ggsvelte/spec@0.3.1

## 0.3.0

### Minor Changes

- b8dcf24: # Use CandidateStore for all hit resolution

  Add paint-ordered `CandidateStore.hitTest()` and route Svelte pointer inspection
  through the render model's existing lazy candidate index. Remove the experimental
  `buildHitIndex` and related `@ggsvelte/core/dom` types so interactive plots no
  longer build and retain a second geometry index.

  Migration: <https://ggsvelte.sh/guide/upgrading#0-2-to-0-3>

- e4b02b5: # Delegate keyboard navigation to CandidateStore

  Let `CandidateStore.traverse()` apply modular sequential steps and preserve
  paint order for directional ties. Svelte inspection now delegates sequential,
  directional, and coincident keyboard navigation to the model-owned store
  without materializing a second candidate traversal list.

  Migration: <https://ggsvelte.sh/guide/upgrading#0-2-to-0-3>

### Patch Changes

- 30db776: # Deepen Candidate construction

  Consolidate source-backed and identity-indexed Candidate construction behind one pipeline module seam while preserving CandidateStore behavior and performance contracts.

- Updated dependencies [f63e498]
- Updated dependencies [378f73c]
- Updated dependencies [0a7b872]
  - @ggsvelte/spec@0.3.0

## 0.2.0

### Minor Changes

- ce685ea: # Add linked interactive legend focus

  Add opt-in pointer, touch, and keyboard legend controls; stable-key emphasis
  propagation; renderer-neutral focus masks with SVG/canvas parity; 24-pixel
  legend targets; typed events and diagnostics; and a three-view example.

  Migration: none — additive

- 70b1070: # Add precise filtering and faceted intervals

  Filter discrete legend groups without changing their color identity, coordinate
  durable interval selections across facets with independent, union, or
  cross-panel semantics, and enter exact accessible selection or zoom bounds for
  linear, log, time, reversed, and band scales.

  Migration: none — additive

### Patch Changes

- f171d83: # Performance and hardening backfill

  Changelog backfill for the performance, bug-fix, and internal-architecture work
  merged between v0.1.1 and this release that did not carry individual
  changesets.

  Performance:

  - Stroked-path hit-testing resolves candidates through an edge AABB shortlist
    (O(log E + k) instead of scanning every edge).
  - Canvas segment strokes batch mirror points and render in Θ(runs); canvas
    accessibility rows are not materialised while the data table is closed.
  - Selection membership checks use parallel `Set`s (O(1) per key), and
    non-union interval walks fuse with a shared candidate projection.
  - Many further allocation and traversal reductions across scales, legends,
    facets, tooltips, and interaction controllers.

  Fixes:

  - Keyed `seedId` pin rebinds require a role match.
  - Legend filter chrome honors `--gg-tooltip-background` and preserves
    contrast; forced-colors paint is deterministic for disabled-at-SSR tool
    buttons.
  - Restored interval selections no longer hit an SSR temporal-dead-zone error.
  - Annotation frames stay rowless for `inputGroups`.

  Internals: source modules were split into smaller single-concern units
  (validate, normalize, error catalog, controllers) with no public API change.

- Updated dependencies [f171d83]
  - @ggsvelte/spec@0.2.0

## 0.1.1

### Patch Changes

- 6b3b581: # Installable registry dependencies

  Publish registry-compatible internal dependency ranges and verify release-shaped tarballs with npm, matching the actual Changesets publishing path.

- Updated dependencies [6b3b581]
  - @ggsvelte/spec@0.1.1

## 0.1.0

### Minor Changes

- c7aecaa: # First public release

  Publish the first public ggsvelte release: a Svelte 5 grammar of graphics with strong defaults, ggplot2-inspired themes and palettes, responsive bounded rendering, agent-friendly portable specs and diagnostics, hybrid SVG/canvas output, accessible opt-in inspection and brushing, complete interaction documentation, and a release-gated compatibility and quality matrix.

### Patch Changes

- Updated dependencies [c7aecaa]
  - @ggsvelte/spec@0.1.0
