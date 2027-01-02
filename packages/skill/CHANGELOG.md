# @ggts-sh/skill

## 1.0.0

### Major Changes

- 078fade: Release ggts `1.0.0` across `@ggts-sh/spec`, `@ggts-sh/core`, `@ggts-sh/compose`, `@ggts-sh/svelte`, `@ggts-sh/react`, `@ggts-sh/cli`, and `@ggts-sh/skill`.

  - Public root and subpath exports follow Semantic Versioning ([ADR-0027](https://github.com/ggts-sh/ggts/blob/main/docs/decisions/0027-semantic-versioning.md)); JSDoc marks exceptions `@experimental` or `@deprecated`. Cross-package helpers live in `@ggts-sh/{spec,core,compose}/internal` outside SemVer, keeping root entries to public API ([ADR-0028](https://github.com/ggts-sh/ggts/blob/main/docs/decisions/0028-internal-entries.md)).
  - Lock `PortableSpec` JSON Schema `v1` (`https://ggts.sh/schema/v1.json`, with `v0.json` as an alias). Ship `validate()` and `lintSpec()` structured diagnostics, DOM-free headless SVG rendering, hybrid SVG/canvas rendering, and the `ggts check` and `ggts render` CLI loop.
  - Align React and Svelte 5 `Coord*` exports (including `CoordCartesian`, `CoordEqual`, and `CoordTransform`), order dodged bars, columns, boxplots, and violins by trained discrete color or fill scale domain across categories, and stop installing the temporal runtime on barrel import: date scale components call `installTemporal()` on render so unbundled SSR and bundled builds produce identical axes. Charts without a date scale component that parse non-ISO dates or format date ticks must call `installTemporal()`.

  Migration: <https://ggts.sh/guide/changelog>

### Patch Changes

- 4abb29d: The skill and the README of `@ggts-sh/svelte` link the Changelog.

  Migration: none — internal: links in the documentation only.

- 00100fa: The catalogs of errors, warnings, and hints have no issue numbers and no notes for the developers of ggts. The skill links the Diagnostics page and the Schema page.

  Migration: none — internal: catalog and skill text only.

- bb6311c: Export `CoordCartesian`, `CoordEqual`, and `CoordTransform` from `@ggts-sh/react` and `@ggts-sh/react/lean`, matching `@ggts-sh/svelte`. Type the `value` prop of React `Coord` as `CoordSpec | "flip"`. Re-export `CoordSpec` and `CoordTransformOptions` from `@ggts-sh/react` and `@ggts-sh/react/lean`. Drop the Svelte-only label from the unregistered coordinate transform error and note React `<CoordTransform>` self-registration in the skill reference.

  Migration: none — additive.

- e890e47: The skill names the content of `/llms-full.txt` and the Markdown copies of the guides.

  Migration: none — internal: skill text only.

- 4916aef: The deprecated `<GGPlot>` props `key`, `legendFocus`, and `legendFilter` report removal in `2.0.0` in JSDoc comments, `DEPRECATED_PLOT_PROP` diagnostics, and the skill reference. They stay available through `1.x`.

  Migration: none — bug fix.

- 7036579: Stop installing the temporal runtime on module load of `@ggts-sh/react` and `@ggts-sh/svelte` temporal scale shells. Each date scale component calls `installTemporal()` when it renders, so unbundled SSR and bundled builds produce identical axes for date-like and ISO columns. Add the `temporal-runtime-missing` advisory in `@ggts-sh/core` naming `installTemporal()` when an auto-detected ISO date or date-like string column renders without the temporal runtime. Update the skill temporal-scales note to match render-time installation.

  Migration: <https://ggts.sh/guide/temporal-scales#load-the-date-code>

## 0.65.0

### Minor Changes

- 7450df8: Remove the exports that only ggts used from the root entries: TypeBox schemas,
  reference tables, limit constants, palette arrays, single pipeline steps, and
  helpers of the adapters. Components, builders, validators, `runPipeline()`,
  `renderToSVGString()`, `registerAll()`, and the CLI are unchanged.

  `@ggts-sh/react` now exports `COMPOSITION_DIAGNOSTIC_CATALOG` and the types of the
  diagnostics that `ondiagnostic` receives.

  Migration: <https://ggts.sh/guide/upgrading#root-entries-export-only-the-public-api>

- 2d34ffd: Publish the `PortableSpec` JSON Schema as version 1. Import it from
  `@ggts-sh/spec/schema/v1.json`, or read <https://ggts.sh/schema/v1.json>.
  `schema/v0.json` returns the same document, so existing package
  imports and ggts.sh links work.

  Migration: none — additive

### Patch Changes

- e1bf885: Remove the `@lifecycle` comments from the package entry points. The packages
  follow Semantic Versioning, and `@experimental` or `@deprecated` marks an
  exception on the export itself. The skill links to the defaults-editions section
  of the production guide.

  Migration: none — internal comments and skill text; no export changes.

## 0.64.1

No changes in this release.

## 0.64.0

### Minor Changes

- a8fb00f: Move facet partitioning/layout (including strip contrast), post-stat coordinate transform projection/tessellation, and polar/radial coordinate projection behind opt-in `registerFacets()`, `registerCoordTransform()`, and `registerPolar()` hooks.

  Migration: <https://ggts.sh/guide/upgrading#opt-in-facet-coord-transform-and-polar-registration>

### Patch Changes

- 74f6f52: Add the `@ggts-sh/core/export` subpath export (`exportPlotSvg`, `exportPlotPng`, and export types) and load it on demand from `<GGPlot>` `exportSvg()` and `exportPng()` in `@ggts-sh/svelte` and `@ggts-sh/react` so initial chart bundles omit `dom/client-export`, `render-svg`, `pipeline/run-scene`, `editions-slim`, `theme-slim`, and (in Svelte) `render-svg-marks` and `render-svg-scene`.

  Split shared scene-chrome helpers into `render-svg-chrome.ts` and shared mark helpers (including `pointShape`) into `render-svg-mark-helpers.ts`, keeping re-exports from `render-svg-scene.ts` and `render-svg-marks.ts` intact.

  `<GGPlot>` `exportSvg()` returns `Promise<string>` instead of `string`. Update callers to `await plot.exportSvg(...)`. Both `exportSvg()` and `exportPng()` capture plot input before the dynamic import, so calling either without a rendered plot root rejects with `"Plot export requires a rendered plot."`. `@ggts-sh/core/dom` keeps re-exporting `exportPlotSvg` and `exportPlotPng`.

  Update `@ggts-sh/skill` references and package READMEs to document the async export methods and `@ggts-sh/core/export`.

  Migration: <https://ggts.sh/guide/upgrading#async-exportsvg-and-exportpng>

## 0.63.0

No changes in this release.

## 0.62.0

No changes in this release.

## 0.61.0

No changes in this release.

## 0.60.0

No changes in this release.

## 0.59.2

No changes in this release.

## 0.59.1

No changes in this release.

## 0.59.0

### Patch Changes

- ccbb3ee: Wrap vertical band axis labels for `guide.wrap` and `guide.mode: "wrap"`, including flipped categorical axes. Keep rotated y-axis titles inside the canvas when tick labels are hidden.

## 0.58.1

No changes in this release.

## 0.58.0

No changes in this release.

## 0.57.0

### Minor Changes

- b4f1563: Keep the tooltip visible and steady while the pointer moves.

  - Bars, columns, and histograms now have contiguous hit areas. Each area crosses the full panel and ends at the midpoint of the gap to the next bar, so the tooltip passes from bar to bar without a flicker. The space above a short bar shows its tooltip too. Bars in a radial coordinate are not changed.
  - The tooltip card follows the pointer. Before, it stayed at the mark and jumped when the next mark was at a different height. For the keyboard and touch it stays beside the mark.
  - Only the viewport limits the card. Before, the chart did, and the card changed side in the middle of the chart. The card is now in the browser top layer, so it can extend past a small chart and past a container with `overflow: hidden`.
  - A second tap on the same mark closes a tooltip that a tap pinned.

  Migration: <https://ggts.sh/guide/upgrading#the-tooltip-follows-the-pointer>

## 0.56.1

No changes in this release.

## 0.56.0

### Minor Changes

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

- 96f56b2: Add declarative `label`, `labelAlign`, `labelOffset`, and `halo` params to annotation-form rule, hline, and vline layers (#2096). Labels follow continuous, temporal, log, and discrete intercepts without manual opposite-axis coordinates, are clamped to panel bounds, and render through PortableSpec, fluent builders, React, Svelte, and headless SVG. The skill reference includes an observed-vs-projected recipe composed from ordinary rect, rule, line, and point layers.

  Migration: none — additive; labels remain omitted by default.

- 9c9e5f7: Sync `@ggts-sh/skill` documentation with recent theme, label, positioning, annotation rule, export, and interaction changes: document edition-3/4 web-native defaults vs `hrbr`, all `ThemeSpec` overrides (`subtitleColor`, `yTitlePosition`, `titlePosition`, `captionPosition`, `captionAlign`), text/label/`sf_text` halo and `checkOverlap` params, `repel` right-edge gutter preconditions and an endpoint-label recipe, declarative rule-label defaults, `GuideColorsteps` and `exportSvg()`/`exportPng()` parity across adapter references, crosshair/tooltip-free inspect summaries, and the live spec-lint and CLI `--inspect` scope.

  Migration: none — skill documentation update only; no runtime API changes.

## 0.55.0

### Minor Changes

- b97a717: Add `focus` and `filter` host interactions to `<GuideColorsteps>` in Svelte and React (#2097). Binned colorsteps preview and commit emphasis for rows in the selected bin, highlight the containing bin on mark hover without requiring `<Inspect>`, support keyboard and linked-controller interaction, and filter rows by serializable numeric bin ranges. Automatically trained bins stay stable as filters change the visible rows, and `GeomBin2d` supports emphasis and filtering by post-stat `count`. Continuous colorbar ramps remain static and retain `INTERACTION_LEGEND_DISCRETE_ONLY` for both focus and filter.

  Migration: none — additive; the guide props are optional. `LegendFilterClause` now optionally carries `bins` for colorsteps and `source: "stat"` for aggregate fields; discrete clauses continue to carry only `values`.

## 0.54.0

No changes in this release.

## 0.53.0

### Minor Changes

- 0c77ce9: Add x/y crosshair axis readouts and crosshair-only inspection (#2086). `mode="xy"` now paints both axis readouts at the crosshair edges, and every `PlotInspectionChange` carries `axisLabels` (`{ x, y }`), the focus position formatted by the trained axis formatters. A new `crosshair` option on `<Inspect>` / `InspectOptions` (`"x" | "y" | "xy" | "none"`, default follows `mode`) picks the painted guides independently of hit resolution: `crosshair="xy"` with `mode="x"` locks pointer hits to the x axis while painting both guides and readouts. A new `tooltip` option (default `true`) mounts no tooltip card when `false`, so crosshair-only inspection needs no CSS override; pinning, keyboard traversal, and `oninspect` are unchanged.

  Migration: none — additive; both new options are optional and `axisLabels` only adds a field to inspection events.

## 0.52.0

### Minor Changes

- 15dc773: Remove the built-in tool rail (`.gg-tool-rail` / `.gg-plot-controls`) and inline bounds editor (`.gg-bounds-editor`) from `<GGPlot>`, along with the `@ggts-sh/core/interaction` exports `shouldShowToolRail`, `ShowToolRailInput`, `boundsEditorInputForScale`, `BoundsEditorInput`, `BoundsEditorInputForScaleOptions`, `formatBoundsDraft`, `validateBoundsDraft`, `BoundsDraft`, `BoundsDraftErrors`, `BoundsDraftValidation`, `BoundsAxis`, `BoundsAction`, `BoundsInputSource`, and `PreciseBoundsApplyEvent`.

  Direct gestures now compose without built-in mode switching: hover inspection stays active alongside point selection, interval selection, and brush zoom; `select` and `zoom` activate their primary gesture by default; and `Delete`/`Backspace` clears the active selection when point or interval selection mode is active. Bind the controlled `tool` prop (`"inspect" | "point" | "select-area" | "zoom-area"`) from your own UI when combining conflicting drag gestures such as interval selection and brush zoom.

  Migration: <https://ggts.sh/guide/upgrading#removed-the-built-in-tool-rail>

## 0.51.2

No changes in this release.

## 0.51.1

No changes in this release.

## 0.51.0

### Patch Changes

- a318ec0: Prevent horizontal discrete legend label-to-swatch collisions on non-Helvetica fonts and Unicode symbol labels: add `GuideThemeSpec.itemGap` (default `>= 16px` and `>= 2.5 * keyGap`) for horizontal inter-item spacing, apply a conservative font-family width profile in `MetricsTableMeasurer` when `theme.fontFamily` is not Helvetica, Arial, or Roboto Condensed, and set `1.0 em` advances for Unicode Geometric Shapes (`U+25A0`–`U+25FF`) and unmapped non-ASCII symbols in `FONT_METRICS`.

  Migration: none — additive.

## 0.50.0

### Patch Changes

- 138f3b5: Add dedicated `stripFill` and `stripText` theme tokens, add the `suppressed-mapped-guide` spec-lint advisory and `strip-contrast-low` pipeline warning, fix built-in facet strip contrast across built-in themes (`clean`, `linedraw`, `wsj`, `solarized`, `solarizeddark`, `solarized_2`, `solarized_2dark`, `hcdark`, `economist_white`), and tighten `labs.title` and `labs.subtitle` guidance in `@ggts-sh/skill`.

  Migration: none — additive.

## 0.49.1

No changes in this release.

## 0.49.0

No changes in this release.

## 0.48.3

### Patch Changes

- d511dcd: Captions are only for source credits or required legal notes. The skill, agent guide, public reference, and eval prompt direct agents to omit captions unless attribution or a required disclaimer is needed. Agents never use captions for commentary or chart narration. The JSON Schema caption description states the same limit.

## 0.48.2

No changes in this release.

## 0.48.1

No changes in this release.

## 0.48.0

No changes in this release.

## 0.47.0

### Patch Changes

- 00e1f32: Add the `area-over-period-totals` spec-lint advisory. On data-bearing specs it warns when an `area` layer's x sits on a regular calendar grid (every value the first day of a year, quarter or month, or an integer year on a linear scale) while the layer holds one total per period — an interior run of zeros or missing x between non-zero values, or, for per-period counts (non-negative integers whose series rise and fall rather than accumulate), fewer than about 30 distinct x values. The area then draws slopes between period boundaries where the data has no value. `lintSpec()` and `validate(spec, { lint: true })` surface it alongside a `col` + `position: "stack"` suggestion; the advisory never blocks a render.

  Migration: none — additive.

## 0.46.0

### Patch Changes

- d13aa0b: Remove the `magma` sequential scheme (#1861). Its ramp was a near-duplicate of `inferno`, so `inferno` is retained unchanged as the replacement and no alias is registered.

  `magma` is gone from `SEQUENTIAL_SCHEME_NAMES`, the scheme enums, and the viridis-family `option` lists. Specs or helpers that still name it fail validation.

  Replace `scheme: "magma"` / `option: "magma"` with `inferno` in color and fill scales, including ordinal sampling and the `scaleColorViridis*()` / `scaleFillViridis*()` constructors.

  Migration: <https://ggts.sh/guide/upgrading#removed-the-magma-sequential-scheme>

## 0.45.0

### Patch Changes

- ede3ce2: Add the `node-link-layout` spec-lint advisory. On data-bearing specs it warns when a `segment` layer's endpoints mostly coincide with `point` rows and at least one node joins three or more non-axis-parallel segments — the shape of a graph drawn from an externally computed layout. `lintSpec()` and `validate(spec, { lint: true })` surface it; the advisory never blocks a render.

  Migration: none — additive.

- 5d793ac: Legend titles can now sit on any side of a legend, and short or wide plots report panel proportion problems without failing the render.

  Legend guides gain `titlePosition` with `"top" | "bottom" | "left" | "right"`. `left` and `right` put a horizontal legend title on the key row, removing the separate title band; `top` retains the previous arrangement. `ThemeSpec` gains `legendTitlePosition` for the plot-wide default, resolved adaptively per legend when omitted.

  Renders now warn with `panel-aspect-extreme` when a panel exceeds 4:1 or falls under 0.25:1, and with `panel-height-share-low` when the panel receives under half the plot height. The warnings are non-blocking. `ThemeSpec.panelAspect: "free"` silences them for intentional strips. Fixed, sf, and radial coordinates are excluded.

  Bottom-legend spacing is compact on short plots, so the panel keeps more of the available height. The improvement is density-dependent; there is no fixed target share.

  To restore the previous title-above-keys arrangement, set `titlePosition: "top"` on a legend guide or `legendTitlePosition: "top"` on the theme.

  Migration: none — additive options; existing specifications remain valid.

- 1e66ae9: State that ggts does not support node-link diagrams or compute graph layouts. Direct agents to a user-chosen graph library or a supported matrix, degree distribution, or group-edge heatmap before they write a spec.

## 0.44.0

### Patch Changes

- 0042a00: Add three ggplot2 parity features for grouped charts (#1825):

  - `facet.space` (`"fixed"`, `"free"`, `"free_x"`, `"free_y"`) on the grid form sizes each column or row by the length of its scale, as in `facet_grid(space = ...)`. `<FacetGrid space>` passes it through. `space` on the wrap form fails with `facet-space-without-grid`.
  - `rule`, `hline`, and `vline` take a constant `params.linetype`, as in `geom_hline(linetype = "dashed")`. A constant `aes.linetype` still wins.
  - Position-scale `labels` accepts an array of strings that names each explicit break in order. A length mismatch, or an array without explicit `breaks`, fails with `scale-labels-breaks-length`.

  Migration: none — additive

- ec64b5b: The registration reference now names `@ggts-sh/react/lean` and `@ggts-sh/svelte/lean`. A new table row says what `<GGPlot>` registers on a lean entry, and the per-family list now covers both lean host entries. Before, the reference said every `<GGPlot>` registers `registerBasic()`, which is false for the lean entries.

## 0.43.2

### Patch Changes

- 56ca612: Teach band-axis label controls, final-size and multi-chart visual inspection, concise labs authoring, legend overflow controls, and constant color/fill aesthetics.

## 0.43.1

No changes in this release.

## 0.43.0

### Minor Changes

- b68b75c: Share interaction behavior between React and Svelte, render React charts during SSR, and qualify both adapters as installed packages. Add typed React grammar children and complete framework examples.

  Add `ggts check` and `ggts render`, move teaching datasets to `@ggts-sh/core/data` with the Svelte compatibility export, and document the shared agent sandbox workflow in one skill package.

  Rename all seven packages from `@ggsvelte/*` to `@ggts-sh/*`, rename the Svelte migration executable to `ggts-codemod`, and serve documentation at `https://ggts.sh`. Existing old-scope installations remain available.

  Migration: https://ggts.sh/guide/upgrading#0-42-to-0-43

## 0.42.0

### Minor Changes

- fec36b3: Add `tooltipTotal` on `<Inspect>` so stacked charts can show a group Total without switching inspect `mode` to `"x"` or `"y"`.

  Migration: none — additive

## 0.41.0

## 0.40.0

### Minor Changes

- d798f17: Add Crameri v8.0.1 categorical `*S` palettes and cyclic `*O` ramps. Cyclic schemes need an explicit domain period and wrap out-of-bounds.

  Migration: none — additive

## 0.39.0

### Patch Changes

- f5ebb1d: Teach agents the opt-in registration contract in `@ggsvelte/skill`. SKILL.md now lists every register/install call that fails at render when omitted: spec-driven `registerAll()`, stat overrides, `installTemporal()`, lean color/style/band/legend families, and named themes on `@ggsvelte/core/headless`.

  Migration: none — skill text

## 0.38.2

## 0.38.1

## 0.38.0

## 0.37.1

## 0.37.0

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

## 0.34.4

### Patch Changes

- 8e07451: Fix y-axis title placement: position relative to the panel grid (`gridLeft - titleOffset`) instead of a hardcoded SVG `x=12`, so the title tracks the left margin and clears wide tick labels.

## 0.34.3

### Patch Changes

- df6cb6a: Fix position-fill tooltips that printed absurd percentages (e.g. "87300%") by publishing post-position proportions as candidate y values, and emit a `percent-labels-out-of-range` advisory when scale labels are percent formats on non-proportion domains.

## 0.34.2

### Patch Changes

- b1e675b: Drop Minard ring-anchor / false linked-selection guidance; teach independent dual panels when series cardinalities differ.

  Migration: none — skill reference only.

## 0.34.1

### Patch Changes

- b981a3a: # Document GGPlot children in ggplot2 thinking order

  Migration: none — docs and skill convention only. Svelte examples, the agent
  skill, and the package README now author mark layers first, then scales /
  coords / facets, then theme / guides / labs, with host-only `<Inspect>` last.
  Runtime assembly was already bag-based; child interleave does not change the
  PortableSpec beyond mark z-order and last-wins folds within a grammar family.

- f93cc00: Document Minard-class ring-anchor points in multi-layer hit hygiene guidance.

  Migration: none — skill reference only.

## 0.34.0

### Patch Changes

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

- cf484fe: # Teach inspect mode selection and multi-layer hit hygiene

  Migration: none — skill reference prose only; no API change.

  Expand `references/interactions.md` and the SKILL.md Interactions pointer so
  agents prefer `mode="auto"` when product auto matches geometry, pin
  `mode="exact"` on violin / boxplot / discrete error bars (auto still freescrolls
  those until #1528), mark decorative furniture `inspect={false}` (Minard-class
  multi-layer hits), and verify hover/pin outside the CLI SVG loop. Records
  keep-single skill packaging for #1530.

## 0.32.1

## 0.32.0

### Minor Changes

- 9f9fafd: Detect year+month/12 linear coordinates as a lint advisory

  `lintSpec` and `ggsvelte-render` (stderr, source `spec-lint`) emit
  `fractional-calendar-years` when a position channel holds year-like numbers
  with month fractions on a linear scale — the pitfall that labels axes and
  Inspect pins as decimals like 1855.9. Prefer ISO month/date strings and a
  time scale. Theme specimens for the Crimean stacked area now use that encoding.

  Migration: none — additive

### Patch Changes

- 1c2803b: Document `CANVAS_AUTO_THRESHOLD` in the dense-scatter recipe without linking the retired canvas-scatter showcase.

## 0.31.2

## 0.31.1

### Patch Changes

- fb5ee0c: # Document CoordRadial and CoordPolar in the agent skill

  Migration: none — skill reference prose only; no API change.

  Teach agents the polar/radial coordinate shells added in 0.31: component
  roster (`CoordRadial`, `CoordPolar`), PortableSpec `type: "radial"`, options
  (`theta`, `start`/`end`, `innerRadius`, `expand`, `clip`, `reverse`, limits),
  and the ggplot2 `coord_polar` alias defaults (clip on; prefer radial for new
  work).

## 0.31.0

## 0.30.2

### Patch Changes

- e30a788: # Document skill test layers and seed trigger fixtures

  Migration: none — package README plus repo-only eval fixtures; no API change.

  Document the three-layer skill test story (content contracts, trigger/disclosure
  contracts, held-out NL→spec evals). Repo-only `evals/trigger-cases.json` seeds
  future agent-in-the-loop skill evals and is not packed to npm.

## 0.30.1

## 0.30.0

### Patch Changes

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

## 0.28.0

### Minor Changes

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

### Patch Changes

- cd7a4c8: # Skill teaches the stat-override registration contract

  docs(skill): teach the stat-override registration contract (#1420). `<Geom*>` children self-register only their DEFAULT stat; the stat usage patterns, the errorbar `stat="summary"` recipe, and the SKILL.md preamble now name the matching `register<Family>()` calls from `@ggsvelte/svelte` (and `registerAll()` for spec-driven surfaces). Agents following the skill previously produced apps that threw "not registered in this build" for `stat="…"` overrides.

## 0.27.0

### Minor Changes

- 2effe5c: # Skill moved to @ggsvelte/skill

  Migration: <https://ggsvelte.sh/guide/upgrading#skill-moved-to-ggsvelte-skill>

  The agent skill is now its own package, `@ggsvelte/skill`, versioned in lock-step with the rest of ggsvelte. The package root is the skill directory: install it and copy/symlink `node_modules/@ggsvelte/skill` into your agent's skills directory as `ggsvelte/`, or point agents at `node_modules/@ggsvelte/skill/SKILL.md` directly. Dependabot now surfaces skill updates for bundled copies.

  **Breaking (pre-1.0):** `@ggsvelte/svelte` no longer bundles the skill — `node_modules/@ggsvelte/svelte/skills/ggsvelte/` is gone. Migrate by adding `@ggsvelte/skill` as a (dev) dependency and copying from there instead.
