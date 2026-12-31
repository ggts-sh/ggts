# Upgrade guide

One section per released 0.x transition, newest first. Each heading is a
stable anchor that changesets and release notes link to. Pre-1.0, breaking
changes ride minor releases; every deprecation or removal ships with a
migration note here.

## Five-minute path

- Check that linked `@ggts-sh/*` packages (`spec`, `core`, `compose`, `react`, `svelte`, `cli`, `skill`) resolve to one compatible release.
- Read only the adjacent transition sections needed for the installed version.
- Apply the before/after source change backed by the migration fixtures.
- Run strict type, build, render, and visual checks before deploying.
- Follow a stable diagnostic anchor if blocked; roll package versions back together if needed.

A spec that carries an `edition` keeps its default look after an upgrade: see
[Defaults editions](/guide/production#defaults-editions).

## 0.64 to 0.65

### Root entries export only the public API

The root entries of `@ggts-sh/spec`, `@ggts-sh/core`, `@ggts-sh/compose`,
`@ggts-sh/react`, and `@ggts-sh/svelte` no longer export names that only
ggts used. Components, `gg()`, `validate()`, `runPipeline()`,
`renderToSVGString()`, `registerAll()`, the CLI, and the other subpaths
are unchanged. TypeScript reports each import that is gone.

Some names have another public entry. If necessary, install its package. Before:

```ts fragment
import { planTemporalAxis, sceneToSVGString } from "@ggts-sh/core";
import { assemblePortableSpec, normalizeInteractionConfig } from "@ggts-sh/react";
import { buildSchemaArtifact, parseTemporalColumn } from "@ggts-sh/spec";
```

After:

```ts fragment
import { assemblePortableSpec } from "@ggts-sh/compose";
import { sceneToSVGString } from "@ggts-sh/core/headless";
import { normalizeInteractionConfig } from "@ggts-sh/core/interaction";
import { planTemporalAxis } from "@ggts-sh/core/temporal";
import schema from "@ggts-sh/spec/schema/v1.json";
import { parseTemporalColumn } from "@ggts-sh/spec/temporal-core";
```

Replace these groups of names:

- **TypeBox schemas**, such as `PlotSpecSchema` and `SpecModule`: call
  `validate()`, or read the JSON Schema in `@ggts-sh/spec/schema/v1.json`.
- **Pipeline steps**, such as `trainColor()` and `buildCandidateStore()`: call
  `runPipeline()` and read `scales`, `scene`, or `candidates`.
- **Diagnostic predicates**, such as `isDuplicateScaleChannelDiagnostic()`:
  compare `diagnostic.code`.
- **Palettes**, such as `VIRIDIS_RAMP_10`: name the scheme in the spec. See
  [palettes](/palettes) and [ramps](/palettes/ramps) for the colors.
- **Tables**, such as `GEOM_REFERENCE`: read the [reference pages](/reference).

The subpaths in the example export more of the removed names.
The `internal` entries are not public API. If you need a name that has no
replacement, [open an issue](https://github.com/ggts-sh/ggts/issues).

## 0.63 to 0.64

### Opt-in facet, coord-transform, and polar registration

Facet partitioning/layout (including strip contrast), post-stat coordinate
transform projection/tessellation, and polar/radial coordinate projection live
behind three idempotent registration calls exported from `@ggts-sh/core`,
`@ggts-sh/core/headless/register`, `@ggts-sh/svelte`, `@ggts-sh/svelte/lean`,
`@ggts-sh/react`, and `@ggts-sh/react/lean`:

- `registerFacets()` installs facet wrap/grid partitioning, panel layout,
  free-scale axis sharing, strip measurement, and strip contrast diagnostics.
- `registerCoordTransform()` installs post-stat coordinate transform
  projection and adaptive path/segment tessellation.
- `registerPolar()` installs polar/radial projection, annular sector
  geometry, radial panel scale remapping, and calls `registerCoordTransform()`.

Default entries (`registerBasic()`, `registerAll()`, `@ggts-sh/core/render`,
`@ggts-sh/svelte`, and `@ggts-sh/react`) call all three. On
`@ggts-sh/core/headless`, `@ggts-sh/svelte/lean`, and `@ggts-sh/react/lean`,
spec-driven callers using facets, `coordTransform()`, or polar/radial
coordinates call the matching register function at startup. Direct
`buildPanelCoordProjector(scales, { type: "radial" })` callers require
`registerPolar()`. On Svelte and React lean entries, `<FacetWrap>`,
`<FacetGrid>`, `<Facet>`, `<CoordPolar>`, and `<CoordRadial>`
self-register on import; on Svelte, `<CoordTransform>` self-registers too
(React exposes `<Coord>` without self-registration).

### Non-date React scale components stop installing Temporal formatting

Non-date scale components in `@ggts-sh/react` and `@ggts-sh/react/lean`, such
as `<ScaleColorBrewer>` and `<ScaleXLog10>`, do not call
`installTemporalWithoutPolyfill()` on import. This matches `@ggts-sh/svelte`,
where temporal scale components install temporal support.

Without a temporal runtime:

- ISO/UTC date columns without an explicit parser, non-UTC `timezone`, or
  custom temporal formatting keep the lean UTC path.
- Explicit temporal `parse` options and non-UTC `timezone` values throw.
- Position axes skip calendar `dateBreaks`, `dateMinorBreaks`, and
  `dateLabels` planning; color and style temporal `labels` emit
  `invalid-label-format` and fall back to default time tick formatting.

Apply one of these updates when a chart needs temporal parsing or calendar
axis formatting without a temporal scale component (such as `<ScaleXDate>`):

- Render a temporal scale component such as `<ScaleXDate>`,
- Call `installTemporal()` from `@ggts-sh/react` (or `registerAll()`, or
  `import "@ggts-sh/core/temporal"`) before mounting the chart, or
- Install `@ggts-sh/core` and call `installTemporalWithoutPolyfill()` when
  dates use UTC.

```ts fragment
import { installTemporal } from "@ggts-sh/react";

installTemporal();
```

### Async exportSvg and exportPng

`<GGPlot>` `exportSvg()` in `@ggts-sh/svelte` and `@ggts-sh/react` returns
`Promise<string>` instead of `string`. Both `exportSvg()` and `exportPng()`
load `@ggts-sh/core/export` on demand so initial chart bundles omit
`dom/client-export`, `render-svg`, `pipeline/run-scene`, `editions-slim`,
`theme-slim`, and (in Svelte) `render-svg-marks` and `render-svg-scene`. Both
methods reject with `"Plot export requires a rendered plot."` if no rendered
plot root exists.

`@ggts-sh/core/dom` keeps re-exporting `exportPlotSvg` and `exportPlotPng`.

Before:

```ts fragment
const svg = plot.exportSvg({ width: 1200, height: 800 });
```

After:

```ts fragment
const svg = await plot.exportSvg({ width: 1200, height: 800 });
```

### RenderModel.viewport requires installCandidates

`RenderModel.viewport` (experimental) builds on first read through `installCandidates()`, matching `RenderModel.candidates`. Callers that read `model.viewport` from `@ggts-sh/core/render` or after per-family `register*()` calls without `registerBasic()` or `registerAll()` must call `installCandidates()` from `@ggts-sh/core` first.

## 0.60 to 0.61

### Live SVG patching API and RectsBatch field removal

The following experimental `@ggts-sh/core` and `@ggts-sh/core/svg-live` surfaces changed:

- `RectsBatch` removes the unused `fillPaint`, `strokePaint`, and `glow`
  fields (they were never rendered for rect batches). Remove any references to
  those fields when constructing or reading `RectsBatch`.
- `@ggts-sh/core/svg-live` exports `createElements` (Trusted-Types-safe SVG
  element construction) and `applyBatchFocusMask` (minimal-move
  `data-gg-focused` focus-order raising with `opacity` attributes).
- `LiveSvgOptions` adds optional `adopt?: SVGSVGElement | boolean` for SSR
  hydration adoption; `LiveSvgHandle` adds
  `applyMasks(masks: readonly (BatchInteractionMask | null)[]): void` and an
  optional `masks` parameter on `update(next, masks?)`.

### Opaque LegendEntryKeyIndex and shared legend modules

The following experimental legend interaction surfaces changed:

- `@ggts-sh/compose` now exports `resolveLegendCapabilities`,
  `resolveLegendFocusCapability`, `resolveLegendFilterCapability`,
  `filterEntriesByChannels`, `legendMatchesChannels`,
  `isLegendFocusPropEnabled`, and `isLegendFilterPropEnabled`.
  `LegendFilterLayerValue` and React `GuideLegend` / `GuideColorsteps`
  `filter.mode` types narrow from `string` to `"include" | "exclude"`, and
  invalid runtime filter modes throw `TypeError`.
- `@ggts-sh/core/interaction` replaces string-keyed legend index helpers
  (`legendIdentityKey` and `keysForLegendEntry`; internal `legendEntryKeys` in
  `legend-focus.ts` is also removed) with an opaque `LegendEntryKeyIndex`
  returned by `buildLegendEntryKeyIndex` and `buildLegendEntryKeyIndexForPlot`. Use `index.keysFor(identity)` and
  `sameLegendEntryIdentity(left, right)` instead of `"${scale}:${entryIndex}"`
  strings.
- `@ggts-sh/core/interaction` adds shared legend target geometry
  (`resolveLegendTargetRect`, `legendTargetAriaLabel`,
  `shouldRevealClearControl`, `CLEAR_HIDE_DELAY_MS`, `LEGEND_PADDING`,
  `LEGEND_TITLE_HEIGHT`, `LEGEND_ROW_HEIGHT`, `LEGEND_STEP_HEIGHT`,
  `LEGEND_MIN_TARGET_SIZE`), legend filter transitions
  (`legendValueToken`, `hasScaledConstantEntry`, `filterFieldFor`,
  `activeLegendFilterBindings`, `computeFilterableLegendEntries`,
  `resolveLegendFilterOptions`, `resolveLegendFilterToggle`,
  `resolveLegendFilterReset`, `reconcileLegendFilterCapabilityAndMode`,
  `reconcileLegendFilterCatalogs`, `reconcileLegendFilterClause`,
  `collectLegendFilterCatalogs`, `stepBin`, `stepFilterCatalog`), legend
  focus transitions and routing (`legendFocusChangeEvent`,
  `hasImplicitStepsPreviewLegend`, `IMPLICIT_STEPS_INSPECT_CONFIG`,
  `NO_EMPHASIS`, `reconcileLegendPreview`, `resolveLegendEmphasisKeys`,
  `resolveLegendPreviewKeysDecision`, `planLegendCommittedReconcile`,
  `planLegendFocusDisabledClear`, `planLegendRovingFocusSync`,
  `resolveLegendKeyAction`, `resolveLegendPointerUpAction`,
  `resolveLegendClickAction`, `resolveLegendClearControlSource`,
  `shouldClearLegendPreviewOnBlur`, `shouldRenderInteractionLiveRegion`,
  `resolveLegendCommitAction`, `resolveLegendPreviewDismissAction`,
  `shouldEmitLegendFocusClear`), and `legendStepOfRow` /
  `binnedScaleForSlot` / `isValueInStepEntry`.
- `PlotDatum` now carries explicit optional `runId?: number` provenance,
  replacing the hidden module-global `runIds` WeakMap.
- `@ggts-sh/svelte` removes all legend and status-chrome `z-index`
  declarations, renders `<LegendTargets>` after `<CaptureSurface>`, and
  places `<fieldset class="gg-legend-filters">` in normal document flow
  outside `.gg-plot-root` without a fixed bottom margin.

Before:

```ts fragment
import {
  buildLegendEntryKeyIndexForPlot,
  keysForLegendEntry,
  legendIdentityKey,
} from "@ggts-sh/core/interaction";

const index = buildLegendEntryKeyIndexForPlot({ model, semanticKey });
const keys = keysForLegendEntry(index, entry.identity);
const raw = index.get(legendIdentityKey(entry.identity));
```

After:

```ts fragment
import {
  buildLegendEntryKeyIndexForPlot,
  sameLegendEntryIdentity,
} from "@ggts-sh/core/interaction";

const index = buildLegendEntryKeyIndexForPlot({ model, semanticKey });
const keys = index.keysFor(entry.identity);
const same = sameLegendEntryIdentity(pressedIdentity, entry.identity);
```

### CandidateStore contract and StaticQuadtree move

The following experimental `@ggts-sh/core` contracts changed:

- `StaticQuadtree` is no longer exported from `@ggts-sh/core/dom`. It moved
  to an internal pure-math module in `@ggts-sh/core`.
- `lineagesOf(ids: Uint32Array): Uint32Array` is now required on
  `CandidateStore` (including `RELEASED_CANDIDATE_STORE`), and
  `queryLineages(rect, mode): Uint32Array` is now required on
  `SemanticViewportPanel`.
- `CandidateStore.dispose()` now sets `epoch` to `-1` (matching
  `RELEASED_CANDIDATE_STORE`) whether called before or after first build.
- `normalizeInteractionConfig()` (also re-exported by `@ggts-sh/svelte`) no
  longer emits `maxDistance: -Infinity` when `mode: "auto"` omits
  `maxDistance`. It returns `maxDistance: 24` and `unboundedAutoX: true`.
  `ResolvedInteractionConfig` in `@ggts-sh/core/interaction`,
  `@ggts-sh/svelte`, and `@ggts-sh/react` includes the optional
  `unboundedAutoX` field. Pass `unboundedAutoX: true` directly to
  `CandidateStore.nearest()` or `SemanticViewportPanel.nearest()` when
  calling them without `normalizeInteractionConfig()`; with `mode: "auto"`,
  `unboundedAutoX: true` lifts only the x-axis limit inside the panel and
  caps other modes at `24` px (overriding `maxDistance`, except `NaN`
  still returns `null`).

### Replace trainZoomBaseline with prepareZoomPipeline

`trainZoomBaseline` is removed from `@ggts-sh/core`. Use
`prepareZoomPipeline(spec, options)` to reuse the unzoomed run across zoom
steps and resets. `prepareZoomPipeline` and its returned `zoomed` argument
accept `SpecInput | PortableSpec`, and `options` accepts all `RunOptions`
except `width`, `height`, `baselineDomains`, and `baselineScales`. The
size function returned by both `preparePipeline` and `prepareZoomPipeline`
also accepts optional `measureText` and `canvasThreshold` overrides per
call.

`TrainResult` from `trainDiscrete` now includes required
`hasLatchedWarning: boolean`, and `ColorScale` includes optional
`hasLatchedWarning?: boolean`.

Before:

```ts fragment
import { preparePipeline, trainZoomBaseline } from "@ggts-sh/core";

const baseline = trainZoomBaseline(spec, options);
const model = preparePipeline(zoomedSpec, { ...options, ...baseline(committed) })(size);
```

After:

```ts fragment
import { prepareZoomPipeline } from "@ggts-sh/core";

const run = prepareZoomPipeline(spec, options);
const model = run(zoomedSpec, committed)(size);
```

## 0.59 to 0.60

### Time zones without a date scale component in React

A scale component of `@ggts-sh/react` that has no dates, such as
`<ScaleColorBrewer>`, no longer adds the Temporal polyfill. A chart needs a
change only if all of these are true:

- The chart sets a time zone other than UTC. It does this in the `timezone`
  prop of a scale component without dates, such as `<ScaleColorContinuous>`,
  or in the `spec` prop.
- The application uses no date scale component, such as `<ScaleXDate>`.
- The chart must run in a browser that has no native `Temporal`.

Call `installTemporal()` once before you mount the chart. Without this call,
the chart throws an error that says that the time zone needs `Temporal`.

```ts fragment
import { installTemporal } from "@ggts-sh/react";

installTemporal();
```

### Selectors for axes and legends in Svelte

The chart of `@ggts-sh/svelte` now draws its axes, grid, strips, and legends
with the SVG text renderer of `@ggts-sh/core`. Only CSS and tests that select
these elements can need a change:

- In a legend with circle keys, the class `gg-legend-key` is now on the group
  around the circle. Replace `circle.gg-legend-key` with
  `.gg-legend-key circle`.
- The elements are now inside a `<g>` element without attributes. Replace a
  child selector, such as `svg > .gg-legend`, with a descendant selector, such
  as `svg .gg-legend`.
- Positions have two decimals, as in `renderToSVGString()`.

## 0.57 to 0.58

### Data keys resolve by row number

This change affects only code that calls `resolveSemanticKeys` or
`resolveSemanticKeysForPlot` from `@ggts-sh/core/interaction`. Charts need
no change.

- `priorKeys` is now a `Map` from row number to key. Before, its keys were
  texts.
- The inputs `rowIdentity`, `dataToken`, and `specToken` are gone. Pass a
  new `Map` when you replace the data or the spec.

## 0.56 to 0.57

### The tooltip follows the pointer

The tooltip card in `@ggts-sh/svelte` and `@ggts-sh/react` follows the
pointer. Before, it stayed at the mark. For the keyboard and touch it stays
beside the mark. Most charts need no change. Check these cases:

- **Browsers:** the card uses the Popover API, which needs Chrome 114,
  Firefox 125, or Safari 17. A simulated DOM for tests needs this API too.
- **Custom styles:** the card is in the browser top layer with
  `position: fixed`. Remove rules that give `.gg-tooltip` a position or a
  `z-index`. A container with `overflow: hidden` no longer clips the card.
- **Bars, columns, and histograms:** each bar has a hit area that fills its
  part of the panel, in the inspect modes `auto`, `exact`, and `x`.
  `maxDistance` does not limit it, and `oninspect` now fires there too.
  The mode `xy` and bars in a radial coordinate are not changed. In
  `@ggts-sh/react`, a click with `select="point"` selects the bar that the
  tooltip shows.
- **Touch:** a second tap on the same mark closes the pinned tooltip.
- **`<Tooltip>` in `@ggts-sh/svelte`:** `width` and `height` are the size of
  the scene, and the parent of the component must be the plot root. The new
  `pointer` prop takes scene coordinates. Without it, the card stays at the
  mark.

## 0.51 to 0.52

### Removed the built-in tool rail

`<GGPlot>` in `@ggts-sh/svelte` and `@ggts-sh/react` no longer renders a
built-in tool rail (`.gg-tool-rail` / `.gg-plot-controls`) or inline
bounds-editor form (`.gg-bounds-editor`). The following exports are removed
from `@ggts-sh/core/interaction`: `shouldShowToolRail`,
`ShowToolRailInput`, `boundsEditorInputForScale`, `BoundsEditorInput`,
`BoundsEditorInputForScaleOptions`, `formatBoundsDraft`,
`validateBoundsDraft`, `BoundsDraft`, `BoundsDraftErrors`,
`BoundsDraftValidation`, `BoundsAxis`, `BoundsAction`,
`BoundsInputSource`, and `PreciseBoundsApplyEvent`.

Direct gestures now work without switching modes first:

- Combining `<Inspect />` with `select="point"` keeps hover tooltips active
  while clicks and Enter toggle point selection.
- `select="interval"` and `zoom` arm immediately on drag without clicking a
  toolbar button.
- Press `Delete` or `Backspace` on the focused chart to clear the active
  selection when point or interval selection mode is active; double-click to
  reset brush zoom.
- When a chart needs mode tabs, clear/reset buttons, or numeric range inputs,
  render them in application UI and bind `tool`, `resetScales()`,
  `setZoom()`, or `createPlotInteraction()`.

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot, Inspect } from "@ggts-sh/svelte";

  const rows = [
    { id: "a", x: 1, y: 10 },
    { id: "b", x: 2, y: 20 },
    { id: "c", x: 3, y: 15 },
  ];
</script>

<!-- Before 0.52: GGPlot mounted a built-in tool rail to switch modes and reset zoom. -->
<GGPlot
  data={rows}
  aes={{ x: "x", y: "y" }}
  select={{ type: "interval" }}
  zoom={{ mode: "xy" }}
>
  <GeomPoint />
  <Inspect identity="id" />
</GGPlot>
```

```svelte fragment
<script lang="ts">
  import {
    createPlotInteraction,
    GeomPoint,
    GGPlot,
    Inspect,
    type InteractionTool,
  } from "@ggts-sh/svelte";

  const rows = [
    { id: "a", x: 1, y: 10 },
    { id: "b", x: 2, y: 20 },
    { id: "c", x: 3, y: 15 },
  ];
  const interaction = createPlotInteraction<string>();
  const scope = { keys: "rows", intervals: "range", x: "x", y: "y" } as const;
  let activeTool = $state<InteractionTool>("select-area");
</script>

<button type="button" onclick={() => (activeTool = "select-area")}
  >Select</button
>
<button type="button" onclick={() => (activeTool = "zoom-area")}>Zoom</button>
<button type="button" onclick={() => interaction.resetZoom({ scope })}
  >Reset zoom</button
>

<GGPlot
  data={rows}
  aes={{ x: "x", y: "y" }}
  select={{ type: "interval" }}
  zoom={{ mode: "xy" }}
  tool={activeTool}
  {interaction}
  interactionScope={scope}
>
  <GeomPoint />
  <Inspect identity="id" />
</GGPlot>
```

## 0.44 to 0.45

### Removed the `magma` sequential scheme

`magma` is gone from the sequential scheme registry because its ramp was a
near-duplicate of `inferno`. `inferno` is unchanged and remains the
replacement. No alias is registered: a spec or helper that still names
`magma` fails validation, so change every use rather than relying on a
deprecation shim.

```json fragment
// Before
{
  "scales": { "color": { "type": "sequential", "scheme": "magma" } }
}
```

```json fragment
// After
{
  "scales": { "color": { "type": "sequential", "scheme": "inferno" } }
}
```

The viridis-family constructors take the same names: replace
`option: "magma"` with `option: "inferno"` in `scaleColorViridisC()`,
`scaleColorViridisD()`, `scaleColorViridisB()` and their fill equivalents.
Ordinal scales that sampled `magma` take the same substitution. The removed
name is also gone from `SEQUENTIAL_SCHEME_NAMES`, so typed code that indexes
the registry needs the same edit.

## 0.42 to 0.43

### ggsvelte is now ggts

The seven packages move from `@ggsvelte/*` to `@ggts-sh/*`. The repository
is `ggts-sh/ggts` and the documentation is at [ggts.sh](https://ggts.sh).
The old npm versions remain available. PortableSpec JSON, appearance editions,
builder names, and grammar semantics keep their existing contracts.

Install the packages your application imports, keeping all seven on the same
release. For example, a Svelte application with the local agent feedback loop:

```sh complete
npm uninstall @ggsvelte/svelte @ggsvelte/core @ggsvelte/cli @ggsvelte/skill
npm install @ggts-sh/svelte @ggts-sh/core
npm install --save-dev @ggts-sh/cli @ggts-sh/skill
```

Use `@ggts-sh/react` for a React application. Core and spec can run without
installing either framework. Update imports from `@ggsvelte/spec`,
`@ggsvelte/core`, `@ggsvelte/compose`, `@ggsvelte/react`, and
`@ggsvelte/svelte` to the matching `@ggts-sh/*` package.

Teaching datasets now live at `@ggts-sh/core/data`; install core directly
when importing them. `@ggts-sh/svelte/data` remains a compatibility re-export.

Replace `ggsvelte-render chart.json` with `ggts render chart.json`:

```sh complete
npm exec -- ggts check chart.json
npm exec -- ggts render chart.json > chart.svg
```

Both commands retain JSON Lines diagnostics on stderr and the existing exit
classes. `check` runs the rendering checks without writing SVG. The Svelte
migration executable is now `ggts-codemod`.

Point agent instructions at `node_modules/@ggts-sh/skill/SKILL.md`. The
skill name is now `ggts`. Replace any copied skill directory with the new
package contents; dependency upgrades do not refresh a copy. One skill covers
the shared grammar and routes to React or Svelte references.

Keep the updated lockfile, then typecheck, build, render, and verify chart
interactions in a browser. The [complete quickstarts](/guide/getting-started)
and [agent workflow](/guide/agents) exercise the new package names.

Earlier sections describe the pre-rename releases; old names in those notes
refer to the packages published at that time.

## 0.38 to 0.39

### Explicit Temporal registration for spec-driven charts

`GGPlot` no longer installs `@js-temporal/polyfill` when its module loads.
The numeric scatter fixture drops 59.5 KB gzip as a result.

Temporal scale children such as `<ScaleXDate>`, `<ScaleYDatetime>`, and
`<ScaleColorDate>` install full Temporal parsing and guide planning, so
component-composed temporal charts need no source change. ISO strings with no
explicit temporal options keep the lean UTC inference path.

Charts driven through `spec` or `layers` have no temporal child to install
the runtime. Call `installTemporal()` once before mounting when those charts
use an explicit temporal parser, timezone, date interval, or full Temporal
guide planning. `registerAll()` includes the same install.

```svelte fragment
<script lang="ts">
  import { GGPlot, installTemporal } from "@ggsvelte/svelte";

  installTemporal();

  const temporalSpec = {
    data: {
      values: [
        { when: "2026-01-01", value: 10 },
        { when: "2026-02-01", value: 20 },
        { when: "2026-03-01", value: 15 },
      ],
    },
    layers: [{ geom: "point" as const, aes: { x: "when", y: "value" } }],
    scales: {
      x: {
        type: "time" as const,
        temporalKind: "date" as const,
      },
    },
  };
</script>

<GGPlot spec={temporalSpec} width={480} height={320} />
```

## 0.28 to 0.29

### Removed Tableau 10, Summer, Winter, and stone schemes

Six categorical `scheme` names (and matching public `*_PALETTE` constants)
are gone:

- `tableau10`
- `tableau_summer`, `tableau_winter`
- `tableau_miller_stone`, `tableau_superfishel_stone`,
  `tableau_nuriel_stone`

Prefer `observable10`, `colorblind`, `Dark2`, `pander`, or another
remaining Tableau scheme (`tableau20`, `tableau_colorblind`,
`tableau_jewel_bright`, …), or pass an explicit `range`.

```json fragment
// Before
{
  "scales": { "color": { "type": "ordinal", "scheme": "tableau10" } }
}
```

```json fragment
// After
{
  "scales": { "color": { "type": "ordinal", "scheme": "observable10" } }
}
```

## 0.27 to 0.28

### Removed spreadsheet, Highcharts, and extra Stata schemes and themes

Nine categorical `scheme` names (and the matching public `*_PALETTE` constants
from `@ggsvelte/core`) are gone:

- `stata_s1color`, `stata_s1rcolor`, `stata_mono`
- `hc`, `hc_dark`
- `calc`, `excel`, `excel_fill`, `excel_new`

A PortableSpec that still names one of those schemes fails validation. Switch
to a remaining scheme — `stata`, `observable10`, `Dark2`, and `pander` are
the usual replacements — or pass an explicit `range` of hex color stops.

Four chart **themes** are also gone: `stata_mono`, `calc`, `excel`, and
`excel_new` (and their Svelte shells `ThemeStatamono`, `ThemeCalc`,
`ThemeExcel`, `ThemeExcelnew`). Prefer `stata`, `stata_s1color`, `bw`,
`classic`, or `minimal`.

```json fragment
// Before: scheme / theme names that no longer validate
{
  "theme": "excel_new",
  "scales": { "color": { "type": "ordinal", "scheme": "excel_new" } }
}
```

```json fragment
// After: pick remaining theme + scheme (or an explicit color range)
{
  "theme": "minimal",
  "scales": { "color": { "type": "ordinal", "scheme": "observable10" } }
}
```

### Removed Accent, Paired, Grey, Google Docs, and Tableau multi-hue schemes

Eight more categorical `scheme` names (and matching public `*_PALETTE`
constants where they existed) are gone:

- `Accent`, `Paired`
- `grey`, `gray`
- `gdocs`
- `tableau_green_orange_teal`, `tableau_red_blue_brown`,
  `tableau_purple_pink_gray`

Theme `gdocs` (and Svelte shell `ThemeGdocs`) is also gone. Prefer
`minimal`, `classic`, or `bw`.

`scaleColorGrey()` / `<ScaleColorGrey />` still work: they bake an explicit
greyscale `range` (optional `start`/`end`). They no longer emit
`scheme: "grey"`.

```json fragment
// Before
{
  "theme": "gdocs",
  "scales": { "color": { "type": "ordinal", "scheme": "Accent" } }
}
```

```json fragment
// After
{
  "theme": "minimal",
  "scales": { "color": { "type": "ordinal", "scheme": "Dark2" } }
}
```

## 0.26 to 0.27

### Explicit registration for spec-driven charts

Apps that declare layers with components (`<GeomPoint>`, `<GeomSmooth>`, …)
need **no change**: each component now registers its own geom batch and
default stat on import, and GGPlot bundles only the geoms and stats a chart
declares. Identity charts (point, line, path, col, bar, area, rule, hline,
vline, text, label, rect, ribbon, segment, count, blank, jitter, step) work
out of the box as before.

Apps that drive GGPlot with a `layers` prop or a `spec`, or call
`runPipeline` / `renderToSVGString` directly, must register specialty
geoms/stats (smooth, boxplot, violin, hex, contour, density_2d, sf, qq, …)
explicitly. A missing registration fails loudly: `Geom "smooth" is not
registered in this build. Call registerAll() …`.

```svelte fragment
<script lang="ts">
  import { GGPlot } from "@ggsvelte/svelte";

  const rows = [
    { x: 1, y: 10 },
    { x: 2, y: 20 },
    { x: 3, y: 15 },
    { x: 4, y: 25 },
  ];
</script>

<!-- Before 0.27: any geom worked from the layers prop — the core barrel
     bundled and registered the full grammar for every app. -->
<GGPlot
  data={rows}
  aes={{ x: "x", y: "y" }}
  layers={[{ geom: "smooth" }]}
  width={480}
  height={320}
/>
```

```svelte fragment
<script lang="ts">
  import { GGPlot, registerAll } from "@ggsvelte/svelte";

  // After 0.27: spec-driven charts (layers prop / spec, no <Geom*> components
  // to self-register) opt into the full grammar once at app startup. Component
  // children need no call — they self-register on import.
  registerAll();

  const rows = [
    { x: 1, y: 10 },
    { x: 2, y: 20 },
    { x: 3, y: 15 },
    { x: 4, y: 25 },
  ];
</script>

<GGPlot
  data={rows}
  aes={{ x: "x", y: "y" }}
  layers={[{ geom: "smooth" }]}
  width={480}
  height={320}
/>
```

- Prefer one `registerAll()` at app startup for the pre-0.27 "full grammar"
  behavior — grammar + Temporal + interaction candidates (also re-exported
  from `@ggsvelte/svelte`).
- Prefer a per-family call (`registerSmooth()`, `registerBoxplot()`, …, from
  `@ggsvelte/core`) for granular opt-in without the full grammar.
- Overriding `stat` to a specialty stat (e.g.
  `<GeomPoint stat="density_2d" />`) needs that stat's register call too —
  the component registers only its default stat.
- Direct `@ggsvelte/core` barrel importers: the barrel is side-effect-free
  now — `registerAll()` restores pre-0.27 import-time registration. The lean
  `@ggsvelte/core/render` entry is unchanged (basic registration on import).

### Skill moved to @ggsvelte/skill

The agent skill (`SKILL.md` + `references/`) no longer ships inside
`@ggsvelte/svelte`. It is its own package, `@ggsvelte/skill`, versioned in
lock-step with the rest of ggsvelte — the package root IS the skill directory:

```sh fragment
npm install --save-dev @ggsvelte/skill
# then copy or symlink it into your agent's skills directory:
cp -R node_modules/@ggsvelte/skill .claude/skills/ggsvelte
```

Or point agents at the stable path
`node_modules/@ggsvelte/skill/SKILL.md` directly. Re-copy on every version
bump; dependabot (or npm-check-updates) surfaces those bumps now. Any checkout
that previously read `node_modules/@ggsvelte/svelte/skills/ggsvelte/` must
switch — that directory is gone.

## 0.22 to 0.23

### CLI moved to @ggsvelte/cli

The `ggsvelte-render` bin no longer ships with `@ggsvelte/svelte`. It is
its own package, `@ggsvelte/cli`, with no Svelte dependency — install it
wherever the command runs (agent sandboxes above all):

```sh fragment
npm install -g @ggsvelte/cli
# or add @ggsvelte/cli as a dependency of the project that invokes it
```

The command name, flags, exit codes, and JSONL diagnostics are unchanged.
`ggsvelte-codemod` still ships with `@ggsvelte/svelte`. If a sandbox image
or CI step ran `ggsvelte-render` via the Svelte package's bin, add
`@ggsvelte/cli` there before upgrading `@ggsvelte/svelte`.

## 0.20 to 0.21

### Row identity on interaction

Durable row identity no longer belongs on the grammar root. Ordinary charts
omit identity entirely: the engine uses an `id` column when present, otherwise
the **row index** (order-stable only — not reorder-safe across data refresh).

Custom durable identity (non-`id` natural keys, composite accessors, pin
rebind across reorder) lives on interaction surfaces:

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot, Inspect } from "@ggsvelte/svelte";

  const rows = [
    { country: "Japan", year: 812, temp: 6.1 },
    { country: "Korea", year: 900, temp: 5.8 },
  ];
</script>

<!-- Before 0.21: plot-level key. -->
<GGPlot data={rows} aes={{ x: "year", y: "temp" }} key="country">
  <GeomPoint />
  <Inspect />
</GGPlot>
```

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot, Inspect } from "@ggsvelte/svelte";

  const rows = [
    { country: "Japan", year: 812, temp: 6.1 },
    { country: "Korea", year: 900, temp: 5.8 },
  ];
</script>

<!-- After 0.21: identity on Inspect (or select / createPlotInteraction). -->
<GGPlot data={rows} aes={{ x: "year", y: "temp" }}>
  <GeomPoint />
  <Inspect identity="country" />
</GGPlot>
```

- Prefer `<Inspect identity="…" />` or `inspect={{ identity: "…" }}` when
  inspect is enabled.
- Prefer `select={{ type: "point", identity: "…" }}` (or interval) when
  selection owns the key without inspect.
- Prefer `createPlotInteraction({ identity: "…" })` when linked plots share
  one controller and the same identity field.
- Resolution order: Inspect → Select → controller → deprecated `key` →
  auto `id` → row index.
- `<GGPlot key>` still dual-reads through 0.21.x and emits
  `DEPRECATED_PLOT_PROP`; it is removed in 0.22.0.

## 0.18 to 0.19

### Legend focus on GuideLegend

Discrete legend focus is no longer a plot-host capability prop. Opt in on the
guide child that owns the aesthetic:

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot } from "@ggsvelte/svelte";

  const rows = [
    { id: "a", x: 1, y: 2, series: "North" },
    { id: "b", x: 2, y: 3, series: "South" },
  ];
</script>

<!-- Before 0.19: legendFocus was a plot-host prop. -->
<GGPlot
  data={rows}
  aes={{ x: "x", y: "y", color: "series" }}
  key="id"
  legendFocus
>
  <GeomPoint />
</GGPlot>
```

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot, GuideLegend } from "@ggsvelte/svelte";

  const rows = [
    { id: "a", x: 1, y: 2, series: "North" },
    { id: "b", x: 2, y: 3, series: "South" },
  ];
</script>

<!-- After 0.19: focus lives on GuideLegend for that aesthetic. -->
<GGPlot data={rows} aes={{ x: "x", y: "y", color: "series" }} key="id">
  <GeomPoint />
  <GuideLegend channel="color" focus />
</GGPlot>
```

- `focus` accepts `true` or `{ preview?: boolean }` (same shape as the old
  plot prop). It is host-only — not a PortableSpec / `guideLegend()` field.
- Only channels with an active `<GuideLegend focus>` get interactive legend
  targets. Enable multiple aesthetics with multiple GuideLegend children.
- A focus-only GuideLegend (no presentation options) does not force
  `type: "legend"`, so continuous colour scales keep their colorbar.
- `<GGPlot legendFocus>` still works plot-wide through 0.19.x and emits
  `DEPRECATED_PLOT_PROP`; it is removed in 0.20.0.
- Handlers stay plot-level: `onlegendfocus`, `oninteraction`, and `key`.

### Legend filter on GuideLegend

Discrete legend filter is no longer a plot-host capability prop. Opt in on the
guide child that owns the aesthetic:

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot } from "@ggsvelte/svelte";

  const rows = [
    { id: "a", x: 1, y: 2, series: "North" },
    { id: "b", x: 2, y: 3, series: "South" },
  ];
</script>

<!-- Before 0.19: legendFilter was a plot-host prop. -->
<GGPlot
  data={rows}
  aes={{ x: "x", y: "y", color: "series" }}
  key="id"
  legendFilter
>
  <GeomPoint />
</GGPlot>
```

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot, GuideLegend } from "@ggsvelte/svelte";

  const rows = [
    { id: "a", x: 1, y: 2, series: "North" },
    { id: "b", x: 2, y: 3, series: "South" },
  ];
</script>

<!-- After 0.19: filter lives on GuideLegend for that aesthetic. -->
<GGPlot data={rows} aes={{ x: "x", y: "y", color: "series" }} key="id">
  <GeomPoint />
  <GuideLegend channel="color" filter />
</GGPlot>
```

- `filter` accepts `true` or `{ mode?, multiple? }` (same shape as the old
  plot prop). It is host-only — not a PortableSpec / `guideLegend()` field.
- Only channels with an active `<GuideLegend filter>` get filter checkboxes.
  Enable multiple aesthetics with multiple GuideLegend children.
- A filter-only GuideLegend (no presentation options) does not force
  `type: "legend"`, so continuous colour scales keep their colorbar.
- `<GGPlot legendFilter>` still works plot-wide through 0.19.x and emits
  `DEPRECATED_PLOT_PROP`; it is removed in 0.20.0.
- Handlers stay plot-level: `onlegendfilter`, `oninteraction`, and `key`.
- Focus and filter coexist on one GuideLegend:
  `<GuideLegend channel="color" focus filter />`.

## 0.11 to 0.12

### Manual color domain/range diagnostic code

Validation used to emit the code `scale-manual-domain-range` when a manual
color/fill scale had mismatched domain and range lengths. It now emits
`color-manual-domain-range` — the same string the pipeline already used —
so agents and the error-reference page have one name for that fault.

If your tooling matches `SpecError.code` or docs anchors by string, update:

- code: `scale-manual-domain-range` → `color-manual-domain-range`
- docs anchor: `#scale-manual-domain-range` → `#color-manual-domain-range`
  (pipeline entry is now `#color-manual-domain-range-pipeline` when both
  sources appear on the page)

Pipeline-only and validation-only catalogs remain separate objects, but dual
codes share one prose source in `@ggsvelte/spec`. `PIPELINE_ERROR_CATALOG`
is also exported from `@ggsvelte/spec` (and still re-exported from
`@ggsvelte/core`).

## 0.12 to 0.13

### Grammar props removed from `<GGPlot>`

The seven grammar props deprecated in 0.11.0 — `theme`, `scales`, `coord`,
`facet`, `labs`, `guides`, and `legend` — are **removed** from
`<GGPlot>` in 0.13.0. Compose them only as declaration-only children. The
`ggsvelte-codemod` still rewrites old source that uses the prop form.

`LayerDescriptor` is removed; use `MarkLayerDescriptor`.

### `normalize()` returns the post-normalize geom union

`normalize()` rewrites five convenience geoms to a canonical name —
`histogram` to `bar`, `freqpoly` to `line`, `jitter` to `point`,
`hline` and `vline` to `rule`. Its declared return type used to name all
49 geoms anyway, so nothing could tell which 44 actually reach the pipeline.

It now returns `NormalizedSpec`, whose layers are `NormalizedLayerSpec` —
the same shape, minus the five names normalize has already removed. Alongside
it, `@ggsvelte/spec` exports `ALIAS_GEOMS`, `GEOM_ALIASES`,
`AliasGeomName` and `NormalizedGeomName`.

Authored specs are unaffected: `PortableSpec` and the published JSON Schema
still accept every one of the 49 names, and `geom: "histogram"` works exactly
as before.

One kind of caller changes. Code that reads geoms back off a normalized spec
and expects all 49 now sees 44:

```ts fragment
// Before — the "histogram" arm was reachable in the type, never at runtime.
const spec: PortableSpec = normalize(input);
for (const layer of spec.layers) {
  if (layer.geom === "histogram") { /* dead branch */ }
}

// After — narrow before normalize, or drop the branch.
const spec = normalize(input); // NormalizedSpec
for (const layer of spec.layers) {
  if (layer.geom === "bar") { /* what histogram became */ }
}
```

Annotating the result as `PortableSpec` still compiles, so passing a
normalized spec on to anything that takes one needs no change.

## 0.10 to 0.11

### Compose the theme as a child layer

The `theme` prop on `<GGPlot>` was deprecated in 0.11.0 and **removed in
0.13.0**. Compose the theme as a declaration-only child — named shells
for every built-in theme, or the generic `<Theme>` escape hatch for dynamic
names and role overrides.

Before:

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot } from "@ggsvelte/svelte";

  // Historical pre-0.13 GGPlot grammar prop (removed). Cast for typecheck.
  /* oxlint-disable-next-line typescript/no-explicit-any -- intentional pre-removal fixture */
  const Plot = GGPlot as any;

  const rows = [
    { x: 1, y: 2 },
    { x: 2, y: 4 },
  ];
</script>

<!-- Before 0.11: theme was a top-level GGPlot prop. -->
<Plot data={rows} aes={{ x: "x", y: "y" }} theme="dark">
  <GeomPoint />
</Plot>
```

After:

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot, ThemeDark } from "@ggsvelte/svelte";

  const rows = [
    { x: 1, y: 2 },
    { x: 2, y: 4 },
  ];
</script>

<!-- After 0.11: compose the theme as a declaration-only child layer. -->
<GGPlot data={rows} aes={{ x: "x", y: "y" }}>
  <GeomPoint />
  <ThemeDark />
</GGPlot>
```

`LayerDescriptor` was renamed to `MarkLayerDescriptor` in 0.11.0 and the
alias was removed in 0.13.0.

### Compose scales as child layers

The `scales` prop on `<GGPlot>` was deprecated in 0.11.0 and **removed in
0.13.0**. Compose scales as declaration-only children — named shells
for every color/fill helper (`<ScaleColorDiscrete/>`, `<ScaleFillManual/>`,
British `Colour` aliases, …), or the generic `<Scale value={…}>` escape hatch
for raw fragments and computed scales. Two children on one channel emit a
`DUPLICATE_SCALE_CHANNEL` advisory (last child still wins).

Named shells route through the matching helpers, so migrating a raw fragment
like `scales={{color:{scheme:"colorblind"}}}` to
`<ScaleColorDiscrete scheme="colorblind"/>` adds `type:"ordinal"` to the
PortableSpec (rendering is unchanged). Use `<Scale value={…}>` when you need
byte-identical PortableSpec.

Before:

```svelte fragment
<script lang="ts">
  import {
    GeomPoint,
    GGPlot,
    scaleColorDiscrete,
  } from "@ggsvelte/svelte";

  // Historical pre-0.13 GGPlot grammar prop (removed). Cast for typecheck.
  /* oxlint-disable-next-line typescript/no-explicit-any -- intentional pre-removal fixture */
  const Plot = GGPlot as any;

  const rows = [
    { x: 1, y: 2, c: "a" },
    { x: 2, y: 4, c: "b" },
  ];
</script>

<!-- Before 0.11: scales was a top-level GGPlot prop. -->
<Plot
  data={rows}
  aes={{ x: "x", y: "y", color: "c" }}
  scales={scaleColorDiscrete({ scheme: "colorblind" })}
>
  <GeomPoint />
</Plot>
```

After:

```svelte fragment
<script lang="ts">
  import {
    GeomPoint,
    GGPlot,
    ScaleColorDiscrete,
  } from "@ggsvelte/svelte";

  const rows = [
    { x: 1, y: 2, c: "a" },
    { x: 2, y: 4, c: "b" },
  ];
</script>

<!-- After 0.11: compose scales as declaration-only child layers. -->
<GGPlot data={rows} aes={{ x: "x", y: "y", color: "c" }}>
  <GeomPoint />
  <ScaleColorDiscrete scheme="colorblind" />
</GGPlot>
```

`PlotDiagnostic` also widens to include `CompositionDiagnostic`
(`DUPLICATE_SCALE_CHANNEL`, `DUPLICATE_PLOT_LAYER`). Exhaustive `switch` on
`.code` needs new arms; handlers annotated `PlotDiagnostic` keep compiling.

### Compose coord as a child layer

The `coord` prop on `<GGPlot>` was deprecated in 0.11.0 and **removed in
0.13.0**. Compose the coordinate system as a declaration-only child —
`<CoordFlip/>`, `<CoordFixed/>` / `<CoordEqual/>`, `<CoordTransform/>`,
`<CoordCartesian/>`, or the generic `<Coord value={…}>` escape hatch. Two
coord children emit a `DUPLICATE_PLOT_LAYER` advisory (last child still wins).

### Compose facet as a child layer

The `facet` prop on `<GGPlot>` was deprecated in 0.11.0 and **removed in
0.13.0**. Compose facets as declaration-only children — `<FacetWrap
field="g"/>`, `<FacetGrid rows="a" cols="b"/>`, or the complete
`<Facet wrap={…} />` surface. Keep `strip` nested
(`strip={{position,show}}`). Two facet children emit a
`DUPLICATE_PLOT_LAYER` advisory (last child still wins). Bare `<Facet/>`
with no wrap/rows/cols fails validation (`facet-form-missing`).

### Compose labs as a child layer

The `labs` prop on `<GGPlot>` was deprecated in 0.11.0 and **removed in
0.13.0**. Compose labels as a declaration-only child —
`<Labs title="Sales" subtitle="FY25" x="Quarter" color="Region"/>`. There is
no `<Labs value={…}>` escape hatch because Labs is a flat bag of strings:
`<Labs {...computed} />` already covers the computed case.

labs is a MERGE family: two `<Labs/>` children setting different keys both
survive. Two children setting the SAME key emit a `DUPLICATE_MERGE_KEY`
advisory and the later one wins.

### Compose guides as child layers

The `guides` prop on `<GGPlot>` was deprecated in 0.11.0 and **removed in
0.13.0**. Guides are keyed by aesthetic, so the child form is one shell per
guide TYPE taking a `channel` prop — the aesthetic is a key, never part of the
component name: `<GuideAxis channel="x" showTicks={false}/>`,
`<GuideLegend channel="color" position="bottom"/>`,
`<GuideColorbar channel="fill"/>`, `<GuideColorsteps channel="color"/>`,
`<GuideNone channel="size"/>`, plus `<Guides value={…}>` for raw or computed
guide bags.

guides is a MERGE family keyed by channel, but the value AT a channel is
replaced whole. Two guide children on one channel emit a
`DUPLICATE_MERGE_KEY` advisory (last child still wins). A top-level guide
child still wins over a scale-local `guide` on the same channel.

The shells carry no scale knowledge and do not guess: `<GuideColorbar/>` over
a discrete color scale fails loudly rather than silently degrading to a legend.

### Compose legend as a child layer

The `legend` prop on `<GGPlot>` was deprecated in 0.11.0 and **removed in
0.13.0**. Compose it as `<Legend order="sorted"/>`.

`<Legend order>` is the plot-wide entry-SORT enum
(`"stable-domain"` | `"present-first-seen"` | `"sorted"`); ordering never
changes color assignments. It is NOT `<GuideLegend order={2}/>`, which is a
per-aesthetic INTEGER placement rank. Same word, unrelated concepts — the two
compose independently on one plot.

### Migrate the grammar props with the codemod

All seven grammar props above move mechanically, so `@ggsvelte/svelte` ships a
codemod. It is opt-in and prints a diff by default — it writes nothing until
you pass `--write`:

```bash complete
# see what would change
npx ggsvelte-codemod src

# apply it
npx ggsvelte-codemod --write src
```

It rewrites `facet`, `coord`, `scales`, `guides`, `legend`, `theme` and
`labs` into their child layers and adds the components to the
`@ggsvelte/svelte` import that already provided `GGPlot`. Migrated children are
inserted BEFORE any child the file already had, because props apply before
children — so a hand-written `<ScaleColorDiscrete/>` keeps winning over a
migrated `scales` prop exactly as it did before.

The rewrite is meaning-preserving, never a style rewrite. It targets the
generic escape hatches (`<Coord value={…}/>`, `<Scale value={…}/>`,
`<Guides value={…}/>`) rather than the named shells this guide recommends by
hand: for scales the named form is not byte-identical (`normalize()` does not
infer a scale `type`), so choosing it is a judgment call the tool does not
make for you. Flat prop bags become named props —
`labs={{ title: "Sales" }}` → `<Labs title="Sales"/>` — falling back to
`<Labs {...expr}/>` for anything it cannot expand losslessly.

One shape is deliberately left alone: `theme={expr}` where `expr` is not a
string literal. `theme` accepts `ThemeName | ThemeSpec` and `<Theme>` has no
`value` hatch, so routing a dynamic value needs a human. Those sites are
printed as `manual change required` with a link back to this guide — the tool
reports them rather than half-migrating them.

Two more things worth knowing: the codemod only touches files that import
`GGPlot` from `@ggsvelte/svelte` (a `GGPlot` of your own is never rewritten),
and it edits only the ranges it changes, so run your formatter afterwards if
you keep multi-line open tags.

### Diagnostic handlers receive `PlotDiagnostic`

`ondiagnostic` now receives the `PlotDiagnostic` union
(`InteractionDiagnostic | DeprecationDiagnostic`). Explicitly annotated
handlers that named `InteractionDiagnostic` alone need a one-line type
widening; inline arrow props continue to infer.

Before:

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot } from "@ggsvelte/svelte";
  import type {
    InteractionDiagnostic,
    PlotDiagnostic,
  } from "@ggsvelte/svelte";

  const rows = [
    { x: 1, y: 2 },
    { x: 2, y: 4 },
  ];

  function legacy(diagnostic: InteractionDiagnostic): void {
    console.warn(diagnostic.code, diagnostic.message);
  }

  // @ts-expect-error Pre-0.11 InteractionDiagnostic-only handlers are not assignable to PlotDiagnostic.
  const ondiagnostic: (diagnostic: PlotDiagnostic) => void = legacy;
</script>

<!-- Before 0.11: ondiagnostic was typed as InteractionDiagnostic only. -->
<GGPlot data={rows} aes={{ x: "x", y: "y" }} {ondiagnostic}>
  <GeomPoint />
</GGPlot>
```

After:

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot } from "@ggsvelte/svelte";
  import type { PlotDiagnostic } from "@ggsvelte/svelte";

  const rows = [
    { x: 1, y: 2 },
    { x: 2, y: 4 },
  ];

  function ondiagnostic(diagnostic: PlotDiagnostic): void {
    console.warn(diagnostic.code, diagnostic.message);
  }
</script>

<!-- After 0.11: ondiagnostic receives PlotDiagnostic (interaction ∪ deprecation). -->
<GGPlot data={rows} aes={{ x: "x", y: "y" }} {ondiagnostic}>
  <GeomPoint />
</GGPlot>
```

## 0.7 to 0.8

### Map style semantics instead of precomputing outputs

Mapped `size`, `linewidth`, and `alpha` now train and render complete
scales. `shape` and `linetype` now use closed finite symbol sets. Remove
application-side radius, opacity, stroke-width, and dash lookup columns when
they only existed to compensate for ignored style mappings. Map the semantic
source field and select a scale family instead.

Before 0.8, applications commonly precomputed a point radius and passed it
through identity:

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot } from "@ggsvelte/svelte";

  // Historical pre-0.13 GGPlot grammar prop (removed). Cast for typecheck.
  /* oxlint-disable-next-line typescript/no-explicit-any -- intentional pre-removal fixture */
  const Plot = GGPlot as any;

  // Before 0.8, applications precomputed symbol radii.
  const rows = [
    { x: 1, y: 2, radius: 2 },
    { x: 2, y: 3, radius: 5 },
    { x: 3, y: 4, radius: 9 },
  ];
</script>

<Plot
  data={rows}
  aes={{ x: "x", y: "y", size: "radius" }}
  scales={{ size: { type: "identity" } }}
>
  <GeomPoint />
</Plot>
```

In 0.8, keep the source measure and let the scale interpolate in symbol area:

```svelte fragment
<script lang="ts">
  import {
    GeomPoint,
    GGPlot,
    ScaleSizeContinuous,
  } from "@ggsvelte/svelte";

  // In 0.8, map the semantic measure and let size interpolate in symbol area.
  const rows = [
    { x: 1, y: 2, magnitude: 4 },
    { x: 2, y: 3, magnitude: 25 },
    { x: 3, y: 4, magnitude: 81 },
  ];
</script>

<GGPlot data={rows} aes={{ x: "x", y: "y", size: "magnitude" }}>
  <GeomPoint />
  <ScaleSizeContinuous range={[2, 9]} />
</GGPlot>
```

Review implicit grouping on line, area, smooth, errorbar, and boxplot layers.
Discrete and binned style mappings now split groups, as color/fill mappings do;
continuous numeric styles do not. If a discrete style is descriptive rather
than structural, author an explicit `group` mapping. Shape/linetype do not
silently interpolate quantitative values: use `type: "binned"` or move the
measure to a numeric style channel.

A mapped `alpha` is now the complete authored opacity aesthetic; it is not
multiplied by a competing scalar geom `alpha` parameter. Remove that scalar
parameter and set the mapped scale's `range` when you need a lower opacity
ceiling.

### Move guide layout into the guide API

Automatic non-position guides now move below the chart when the viewport is at
most 480px or a right guide would leave less than 320px of readable panel.
Bottom colorbars/colorsteps are horizontal and discrete keys wrap without
shrinking text. If an application positioned or hid the old fixed right legend
with surrounding CSS, remove that workaround and author portable guide intent:

```svelte fragment
<script lang="ts">
  import { GGPlot, GeomPoint } from "@ggsvelte/svelte";

  // Before 0.8, automatic legends always occupied the fixed right column.
  const rows = [
    { x: 1, y: 2, region: "North" },
    { x: 2, y: 3, region: "South" },
  ];
</script>

<GGPlot data={rows} aes={{ x: "x", y: "y", color: "region" }}>
  <GeomPoint />
</GGPlot>
```

In 0.8, declare the alternate presentation directly:

```svelte fragment
<script lang="ts">
  import { GGPlot, GeomPoint, GuideLegend } from "@ggsvelte/svelte";

  // Since 0.8, guide presentation is portable and responsive without changing scale math.
  const rows = [
    { x: 1, y: 2, region: "North" },
    { x: 2, y: 3, region: "South" },
  ];
</script>

<GGPlot data={rows} aes={{ x: "x", y: "y", color: "region" }}>
  <GeomPoint />
  <GuideLegend channel="color" position="bottom" direction="horizontal" />
</GGPlot>
```

Top-level `guides` override scale-local `guide` settings. Use
`guideNone()` for suppression and `force: true` only when an identity or
single-value manual guide is intentional. Guide appearance does not alter scale
domains or assignments. Exact discrete entries remain focus/filter targets;
numeric guide ticks and bins remain representative and non-interactive.

## 0.8 to 0.9

### Constrain the data rectangle instead of the outer box

Before 0.9, CSS `aspect-ratio` on a chart wrapper constrained the complete SVG.
Axes, titles, and guides still changed the inner panel ratio, so equal data
units could render at unequal physical lengths:

```svelte fragment
<script lang="ts">
  import { GGPlot, GeomLine } from "@ggsvelte/svelte";

  // Before 0.9, an outer CSS aspect ratio could not preserve data-unit lengths
  // after axes, titles, and guides consumed chart space.
  const circle = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
    { x: 1, y: 0 },
  ];
</script>

<div style="aspect-ratio: 1">
  <GGPlot data={circle} aes={{ x: "x", y: "y" }}>
    <GeomLine />
  </GGPlot>
</div>
```

Since 0.9, remove that wrapper workaround and author the coordinate directly:

```svelte fragment
<script lang="ts">
  import { CoordFixed, GGPlot, GeomLine } from "@ggsvelte/svelte";

  // Since 0.9, constrain the measured data rectangle instead of the outer box.
  const circle = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
    { x: 1, y: 0 },
  ];
</script>

<GGPlot data={circle} aes={{ x: "x", y: "y" }}>
  <GeomLine />
  <CoordFixed />
</GGPlot>
```

`coordFixed({ ratio: 1 })` measures the trained data rectangle after chart
chrome is allocated and letterboxes it without distortion. Fixed aspect now
rejects `facet.scales` values `"free"`, `"free_x"`, and `"free_y"`; switch those
facets to `"fixed"` or remove the fixed coordinate rather than presenting a
false shared physical scale.

## 0.6 to 0.7

### Choose explicit color/fill families

Color/fill now exposes complete continuous, discrete, binned, transformed,
temporal, manual, and identity helpers. Existing `ordinal` and `sequential`
JSON remains canonical. Review charts that relied on implicit continuous
clamping: with an explicit domain, the default `oob: "censor"` now uses
`unknownValue`; opt into `oob: "squish"` to clamp deliberately.

Use `type: "binned"` plus semantic `breaks` for colorsteps. Manual scales
require one range color per explicit domain value and never recycle extras.
Identity scales accept validated hex source values and suppress their guide by
default. Replace ad-hoc preprocessing with `scaleColorDate`/
`scaleColorDatetime` and an explicit parser when date order is ambiguous.

Before 0.7, an explicit continuous color domain clamped implicitly:

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot } from "@ggsvelte/svelte";

  // Historical pre-0.13 GGPlot grammar prop (removed). Cast for typecheck.
  /* oxlint-disable-next-line typescript/no-explicit-any -- intentional pre-removal fixture */
  const Plot = GGPlot as any;

  const rows = [
    { x: 1, y: 2, score: -10 },
    { x: 2, y: 3, score: 50 },
    { x: 3, y: 4, score: 110 },
  ];
</script>

<Plot
  data={rows}
  aes={{ x: "x", y: "y", color: "score" }}
  scales={{ color: { type: "sequential", domain: [0, 100] } }}
>
  <GeomPoint />
</Plot>
```

In 0.7, opt into clamping when it is the intended encoding:

```svelte fragment
<script lang="ts">
  import {
    GeomPoint,
    GGPlot,
    ScaleColorContinuous,
  } from "@ggsvelte/svelte";

  const rows = [
    { x: 1, y: 2, score: -10 },
    { x: 2, y: 3, score: 50 },
    { x: 3, y: 4, score: 110 },
  ];
</script>

<GGPlot data={rows} aes={{ x: "x", y: "y", color: "score" }}>
  <GeomPoint />
  <ScaleColorContinuous domain={[0, 100]} oob="squish" />
</GGPlot>
```

`RenderModel.guidePlans` now includes serializable `discrete`, `colorbar`,
and `colorsteps` plans beside axes. Code that assumed every plan was an axis
must narrow on `plan.type === "axis"` before reading axis-only fields.

## 0.5 to 0.6

### Move position transforms before statistics

Position transforms now follow ggplot2 staging: parsing, source-limit OOB, and
the scale transform happen before statistics and positions. The old late
projection produced incorrect smooths, bins, densities, summaries, and
boxplots. This is the pre-1.0 semantic-correctness exception in decision 0015;
there is no legacy staging switch.

Authored `type: "log"` still validates, but canonical specs now store
`type: "linear", transform: "log10"`. Prefer the explicit transform or
`scaleXLog10`/`scaleYLog10` helpers. A codemod would only rewrite spelling
and cannot decide whether changed statistics are intended, so migration remains
a manual chart review.

Before 0.6, this fit used the old late log projection:

```svelte fragment
<script lang="ts">
  import { GeomPoint, GeomSmooth, GGPlot } from "@ggsvelte/svelte";

  // Historical pre-0.13 GGPlot grammar prop (removed). Cast for typecheck.
  /* oxlint-disable-next-line typescript/no-explicit-any -- intentional pre-removal fixture */
  const Plot = GGPlot as any;

  const rows = [
    { latency: 1, throughput: 8 },
    { latency: 10, throughput: 18 },
    { latency: 100, throughput: 31 },
    { latency: 1000, throughput: 47 },
  ];
</script>

<Plot
  data={rows}
  aes={{ x: "latency", y: "throughput" }}
  scales={{ x: { type: "log", domain: [1, 1000] } }}
>
  <GeomPoint />
  <GeomSmooth method="lm" />
</Plot>
```

In 0.6, make the pre-stat transform and limit policy explicit, then compare the
fit with the intended analysis. The zero expansion below restores flush bounds;
the new default for non-temporal continuous and binned scales is 5%
multiplicative display expansion, including pinned domains.

```svelte fragment
<script lang="ts">
  import {
    GeomPoint,
    GeomSmooth,
    GGPlot,
    ScaleXLog10,
  } from "@ggsvelte/svelte";

  const rows = [
    { latency: 1, throughput: 8 },
    { latency: 10, throughput: 18 },
    { latency: 100, throughput: 31 },
    { latency: 1000, throughput: 47 },
  ];
</script>

<GGPlot data={rows} aes={{ x: "latency", y: "throughput" }}>
  <GeomPoint />
  <GeomSmooth method="lm" />
  <ScaleXLog10
    domain={[1, 1000]}
    oob="censor"
    expand={{ mult: 0, add: 0 }}
    nice={false}
  />
</GGPlot>
```

### Review limits, zoom, and transformed units

A pinned `domain` is now an unexpanded source limit. The default
`oob: "censor"` removes out-of-limit values before stats;
`oob: "squish"` clamps them before transform/stats. Brush zoom writes a
semantic domain with `nice: false` and zero expansion, so it intentionally
re-runs stats on the zoomed subset rather than acting like a post-stat
coordinate crop. Use a wider scale domain or squish only when that is the
intended analysis; a future coordinate-transform API owns visual-only zoom.

Position offsets and stack totals are transformed-space units. Under log10 or
sqrt, numeric `stat_bin` `binwidth`, `boundary`, and `center` are also
transformed-space units: for example log10 `boundary: 0` means semantic 1,
not `log10(0)`.

### Update scale and interaction inspection

Continuous log10/sqrt scales no longer report trained `type: "log"`.
`RenderModel.scales`, `AxisGuidePlan`, interval selections, and precise
bounds use family-plus-transform contracts:

```text fragment
scale type / guide scaleType / interval kind: "linear"
transform: "identity" | "log10" | "sqrt"
```

Reject or migrate transient snapshots containing `kind: "log"`; pre-1.0
interaction snapshots do not have a compatibility branch. Keep semantic
source-space domains and apply the named transform exactly once.

## 0.2 to 0.3

### Replace custom hit indexes with CandidateStore

The experimental `buildHitIndex` export and its `SceneHitIndex` types have been
removed. Every render model already owns a lazy `CandidateStore` with the same exact
geometry hit behavior, so custom browser hosts no longer build and retain a second
spatial index.

Before 0.3:

```ts fragment
import { buildHitIndex } from "@ggsvelte/core/dom";

const hitIndex = buildHitIndex(model.scene);
const hit = hitIndex.hitTest(plotX, plotY);
```

In 0.3, use the model-owned candidate identity directly. `hitTest()` follows
paint order, honors panel clipping, and returns `CandidateFacts`. Rectangle
queries remain available as `model.candidates.queryRect(...)` candidate ids.

```svelte fragment
<script lang="ts">
  import {
    GeomPoint,
    GGPlot,
    Inspect,
    type RenderModel,
  } from "@ggsvelte/svelte";

  const rows = [
    { id: "a", x: 1, y: 3 },
    { id: "b", x: 2, y: 4 },
  ];
  let model = $state<RenderModel | null>(null);
  let hitRow = $state<number | null>(null);

  function inspectPlotPixel(x: number, y: number): void {
    hitRow = model?.candidates.hitTest(x, y)?.rowIndex ?? null;
  }
</script>

<GGPlot
  data={rows}
  aes={{ x: "x", y: "y" }}
  key="id"
  onrender={(next) => (model = next)}
>
  <GeomPoint />
  <Inspect />
</GGPlot>

<button type="button" onclick={() => inspectPlotPixel(100, 100)}>
  Resolve plot pixel
</button>
<p>{hitRow === null ? "No hit" : `Row ${hitRow}`}</p>
```

For a separately constructed scene, call `buildCandidateStore(scene, {
hitTolerance })` from `@ggsvelte/core`. The old tolerance default remains 3
plot pixels.

## 0.1 to 0.2

No source changes are required: every 0.1 prop, callback, and export keeps
working in 0.2. One environment requirement changed: the `svelte` peer
dependency floor rose from `^5.29.0` to `^5.33.1`, so upgrade Svelte first.
The additions below are optional to adopt.

### Optional: shared interaction state with a controller

0.2 adds `createPlotInteraction` for linked views: selection, emphasis, and
zoom state shared across plots, controls, and tables. Chart-local props and
callbacks remain fully supported — reach for a controller only when more than
one surface consumes the same interaction state.

Chart-local (unchanged from 0.1):

```svelte fragment
<script lang="ts">
  import {
    GeomPoint,
    GGPlot,
    type PlotSelection,
  } from "@ggsvelte/svelte";

  const rows = [
    { id: "a", flipper: 181, mass: 3750, species: "Adelie" },
    { id: "b", flipper: 195, mass: 3800, species: "Chinstrap" },
    { id: "c", flipper: 217, mass: 4500, species: "Gentoo" },
  ];
  let selection = $state<PlotSelection<string> | null>(null);
</script>

<GGPlot
  data={rows}
  aes={{ x: "flipper", y: "mass", color: "species" }}
  key="id"
  select={{ type: "point", multiple: true }}
  onselect={(event) => (selection = event)}
>
  <GeomPoint />
</GGPlot>

<p>{selection === null ? 0 : selection.keys.length} selected</p>
```

Shared controller (new in 0.2, optional):

```svelte fragment
<script lang="ts">
  import {
    createPlotInteraction,
    GeomPoint,
    GGPlot,
  } from "@ggsvelte/svelte";

  const rows = [
    { id: "a", flipper: 181, mass: 3750, species: "Adelie" },
    { id: "b", flipper: 195, mass: 3800, species: "Chinstrap" },
    { id: "c", flipper: 217, mass: 4500, species: "Gentoo" },
  ];
  const scope = { keys: "row-id", x: "flipper-mm", y: "mass-g" } as const;
  const interaction = createPlotInteraction<string>();
  const selected = $derived(interaction.selected(scope));
</script>

<GGPlot
  data={rows}
  aes={{ x: "flipper", y: "mass", color: "species" }}
  key="id"
  select={{ type: "point", multiple: true }}
  {interaction}
  interactionScope={scope}
>
  <GeomPoint />
</GGPlot>

<p>{selected.length} selected</p>
```

See the [linked views example](/examples/interaction/linked-views) and
[Interactions](/guide/interactions) for the full controller contract.

### Deprecated type aliases

Unchanged in 0.2: these pre-0.1 names have been deprecated since 0.1.0 and
still compile. Replace them when convenient:

- `BrushSelection` → `IntervalSelection`
- `TooltipContext` → `PlotInspectionChange`
- `ZoomDomains` → `ReadonlyZoomDomains`

See [Interactions](/guide/interactions) for current options, event shapes,
and identity requirements.
