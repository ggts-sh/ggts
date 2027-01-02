# Upgrade notes for 0.x {#upgrade-guide}

Each section has the edits from one 0.x version to the next, newest first. The
[Changelog](/guide/changelog) has 1.0 and later.

## 0.64 to 0.65 {#five-minute-path}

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

The subpaths in the example export more of the removed names. The `internal`
entries are not public API. If a name has no replacement,
[open an issue](https://github.com/ggts-sh/ggts/issues).

## 0.63 to 0.64

### Opt-in facet, coord-transform, and polar registration

The default entries need no edit. In `@ggts-sh/core/headless`,
`@ggts-sh/react/lean`, and `@ggts-sh/svelte/lean`, a chart from a spec needs a
call at startup for each of these features:

| Feature                                | Call                       |
| -------------------------------------- | -------------------------- |
| Facets                                 | `registerFacets()`         |
| `coordTransform()`                     | `registerCoordTransform()` |
| Polar and radial coordinates           | `registerPolar()`          |
| `buildPanelCoordProjector()`, `radial` | `registerPolar()`          |

`<FacetWrap>`, `<FacetGrid>`, `<Facet>`, `<CoordPolar>`, and `<CoordRadial>`
make the call at import. In Svelte, `<CoordTransform>` does too. For
`@ggts-sh/core/headless`, import the functions from
`@ggts-sh/core/headless/register`.

### Non-date React scale components stop installing Temporal formatting

A scale component of `@ggts-sh/react` without dates, such as
`<ScaleColorBrewer>` and `<ScaleXLog10>`, no longer installs the date
functions. A chart needs an edit if it has no date scale component, such as
`<ScaleXDate>`, and uses one of these options:

- a date `parse` option, or a `timezone` other than UTC: the chart throws.
- `dateBreaks`, `dateMinorBreaks`, or `dateLabels`: the axis ignores them.
- date `labels` on a color or style scale: the chart gives the warning
  `invalid-label-format` and uses the default format.

Call `installTemporal()` once before you mount the chart. For dates in UTC,
`installTemporalWithoutPolyfill()` from `@ggts-sh/core` is sufficient.

```ts fragment
import { installTemporal } from "@ggts-sh/react";

installTemporal();
```

### Async exportSvg and exportPng

`exportSvg()` of `<GGPlot>` returns a `Promise<string>`. `exportSvg()` and
`exportPng()` reject with `"Plot export requires a rendered plot."` before the
first render.

Before:

```ts fragment
const svg = plot.exportSvg({ width: 1200, height: 800 });
```

After:

```ts fragment
const svg = await plot.exportSvg({ width: 1200, height: 800 });
```

### RenderModel.viewport requires installCandidates

If you call `runPipeline()` and read `model.viewport`, call
`installCandidates()` from `@ggts-sh/core` first. `registerAll()` and
`<GGPlot>` include the call.

## 0.60 to 0.61

### Live SVG patching API and RectsBatch field removal

For code that uses `RectsBatch` or `@ggts-sh/core/svg-live`:

- `RectsBatch` has no `fillPaint`, `strokePaint`, or `glow`. Remove them.
- `LiveSvgHandle` has the new method `applyMasks(masks)`, and `update()` takes
  an optional second argument, `masks`.
- `LiveSvgOptions` has the new option `adopt`, for SVG from the server.

### Opaque LegendEntryKeyIndex and shared legend modules

For code that uses `@ggts-sh/core/interaction`, sets `filter.mode` on a legend, or
styles the legend in Svelte:

- `legendIdentityKey` and `keysForLegendEntry` are gone. Use
  `index.keysFor(identity)` and `sameLegendEntryIdentity(left, right)`.
- `filter.mode` of `GuideLegend` and `GuideColorsteps` is `"include"` or
  `"exclude"`. Another value throws a `TypeError`.
- In Svelte, the legend and the status text have no `z-index`.
  `<fieldset class="gg-legend-filters">` is outside `.gg-plot-root`, without a
  margin below it.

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

For code that uses the hit test of `@ggts-sh/core`:

- `@ggts-sh/core/dom` no longer exports `StaticQuadtree`.
- `CandidateStore` must have `lineagesOf(ids)`, and `SemanticViewportPanel` must
  have `queryLineages(rect, mode)`.
- `CandidateStore.dispose()` sets `epoch` to `-1`.
- For `mode: "auto"` without `maxDistance`, `normalizeInteractionConfig()`
  returns `maxDistance: 24` and `unboundedAutoX: true`. Before, it returned
  `maxDistance: -Infinity`. If you call `nearest()` without this function, pass
  `unboundedAutoX: true`.

### Replace trainZoomBaseline with prepareZoomPipeline

`trainZoomBaseline` is gone. `prepareZoomPipeline(spec, options)` uses the run
without zoom again for each zoom step. `options` takes the options of
`runPipeline()`, except `width`, `height`, `baselineDomains`, and
`baselineScales`. `TrainResult` of `trainDiscrete` has the new required field
`hasLatchedWarning`.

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

`<GGPlot>` no longer draws buttons for its tools (`.gg-tool-rail`,
`.gg-plot-controls`) or a form for the bounds (`.gg-bounds-editor`).
`@ggts-sh/core/interaction` no longer exports `shouldShowToolRail`,
`boundsEditorInputForScale`, `formatBoundsDraft`, `validateBoundsDraft`, and
their types.

The gestures need no button:

- With `<Inspect />` and `select="point"`, a hover shows the tooltip, and a
  click or Enter selects the point.
- With `select="interval"` or `zoom`, a drag selects or zooms.
- Delete or Backspace clears the selection, and a double click resets the zoom.

For buttons or number fields, draw them in your page and use `tool`,
`resetScales()`, `setZoom()`, or `createPlotInteraction()`.

Before:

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

After:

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

`magma` is gone, because its colors were almost the same as those of `inferno`.
A spec with `magma` fails the validation. Replace it in `scheme`, and in the
`option` of `scaleColorViridisC()`, `scaleColorViridisD()`,
`scaleColorViridisB()`, and their fill functions. It is also gone from
`SEQUENTIAL_SCHEME_NAMES`.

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

## 0.42 to 0.43

### ggsvelte is now ggts

The packages `@ggsvelte/*` are now `@ggts-sh/*`. A spec, the editions, and the
names of builders and components are the same. The notes below this section use
the old package names.

Replace the packages. Use `@ggts-sh/react` for React:

```sh complete
npm uninstall @ggsvelte/svelte @ggsvelte/core @ggsvelte/cli @ggsvelte/skill
npm install @ggts-sh/svelte @ggts-sh/core
npm install --save-dev @ggts-sh/cli @ggts-sh/skill
```

Replace `ggsvelte-render chart.json` with `ggts render chart.json`:

```sh complete
npm exec -- ggts check chart.json
npm exec -- ggts render chart.json > chart.svg
```

- Replace `@ggsvelte/` with `@ggts-sh/` in each import.
- Import the datasets from `@ggts-sh/core/data`. `@ggts-sh/svelte/data` also works.
- Replace `ggsvelte-codemod` with `ggts-codemod`.
- Replace each copy of the skill with the files in
  `node_modules/@ggts-sh/skill`. The name of the skill is now `ggts`.

## 0.38 to 0.39

### Explicit Temporal registration for spec-driven charts

A component such as `<ScaleXDate>` installs the date functions. A chart from
`spec` or `layers` does not. If it sets a date parser, a time zone, a date
interval, or the breaks or labels of a date axis, call `installTemporal()` once before you mount it. `registerAll()`
includes the call. ISO dates without these options need no call.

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

These palettes and their `*_PALETTE` constants are gone: `tableau10`,
`tableau_summer`, `tableau_winter`, `tableau_miller_stone`,
`tableau_superfishel_stone`, and `tableau_nuriel_stone`. Use another palette,
such as `observable10` or `tableau20`, or set a `range`.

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

- These palettes and their `*_PALETTE` constants are gone: `stata_s1color`,
  `stata_s1rcolor`, `stata_mono`, `hc`, `hc_dark`, `calc`, `excel`,
  `excel_fill`, and `excel_new`. Use `stata`, `observable10`, `Dark2`, or
  `pander`, or set a `range`.
- These themes are gone: `stata_mono`, `calc`, `excel`, and `excel_new`, with
  the components `ThemeStatamono`, `ThemeCalc`, `ThemeExcel`, and
  `ThemeExcelnew`. Use `stata`, `stata_s1color`, `bw`, `classic`, or `minimal`.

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

- These palettes and their `*_PALETTE` constants are gone: `Accent`, `Paired`,
  `grey`, `gray`, `gdocs`, `tableau_green_orange_teal`, `tableau_red_blue_brown`,
  and `tableau_purple_pink_gray`.
- The theme `gdocs` and the component `ThemeGdocs` are gone. Use `minimal`,
  `classic`, or `bw`.
- `scaleColorGrey()` and `<ScaleColorGrey />` still work. They set a `range` in
  place of the scheme `grey`.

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

A chart with components, such as `<GeomSmooth>`, needs no edit: each component
registers its geom and its default stat. A chart from `layers` or `spec`, or a
call of `runPipeline()` or `renderToSVGString()`, needs `registerAll()` once at
startup if it uses a geom or a stat that is not basic. Without it, the chart
throws `Geom "smooth" is not registered in this build`.

The basic geoms are point, line, path, col, bar, area, rule, hline, vline, text,
label, rect, ribbon, segment, count, blank, jitter, and step.

Before:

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

After:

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

- To register one family, call its function from `@ggsvelte/core`, such as
  `registerSmooth()` or `registerBoxplot()`.
- A component with another stat, such as `<GeomPoint stat="density_2d" />`, needs
  the function of that stat.
- An import of `@ggsvelte/core` no longer registers a geom. An import of
  `@ggsvelte/core/render` still registers the basic geoms.

### Skill moved to @ggsvelte/skill

The agent skill is in its own package. The directory
`node_modules/@ggsvelte/svelte/skills/ggsvelte/` is gone.

```sh fragment
npm install --save-dev @ggsvelte/skill
# then copy or symlink it into your agent's skills directory:
cp -R node_modules/@ggsvelte/skill .claude/skills/ggsvelte
```

Copy the skill again after each update, or let the agent read
`node_modules/@ggsvelte/skill/SKILL.md`.

## 0.22 to 0.23

### CLI moved to @ggsvelte/cli

`ggsvelte-render` is in its own package, which does not need Svelte:

```sh fragment
npm install -g @ggsvelte/cli
# or add @ggsvelte/cli as a dependency of the project that invokes it
```

The options, the exit codes, and the diagnostics are the same.
`ggsvelte-codemod` stays in `@ggsvelte/svelte`.

## 0.20 to 0.21

### Row identity on interaction

The prop `key` of `<GGPlot>` is deprecated. It still works and gives the hint
`DEPRECATED_PLOT_PROP`. Name the field on the part that uses it:

- `<Inspect identity="country" />`
- `select={{ type: "point", identity: "country" }}`
- `createPlotInteraction({ identity: "country" })` for linked charts

Without a name, ggts uses the column `id`. If there is no such column, it uses
the row number, which changes when the order of the rows changes.

Before:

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

After:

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

## 0.18 to 0.19

### Legend focus on GuideLegend

The prop `legendFocus` of `<GGPlot>` is deprecated. It still works and gives the
hint `DEPRECATED_PLOT_PROP`. Set `focus` on the legend of the channel.

Before:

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

After:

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

- `focus` is `true` or `{ preview?: boolean }`. It is a prop of the component and
  not a field of a spec.
- Each channel needs its own `<GuideLegend focus />`.
- A `<GuideLegend focus />` without other options keeps the color bar of a
  continuous scale.
- `onlegendfocus` and `oninteraction` stay on `<GGPlot>`.

### Legend filter on GuideLegend

The prop `legendFilter` of `<GGPlot>` is deprecated. It still works and gives the
hint `DEPRECATED_PLOT_PROP`. Set `filter` on the legend of the channel.

Before:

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

After:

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

- `filter` is `true` or `{ mode?, multiple? }`. It is a prop of the component and
  not a field of a spec.
- Each channel needs its own `<GuideLegend filter />`. One legend can have `focus`
  and `filter`.
- A `<GuideLegend filter />` without other options keeps the color bar of a
  continuous scale.
- `onlegendfilter` and `oninteraction` stay on `<GGPlot>`.

## 0.12 to 0.13

### Grammar props removed from `<GGPlot>`

The props `theme`, `scales`, `coord`, `facet`, `labs`, `guides`, and `legend` are
gone. Use [child components](/guide/upgrading#0-10-to-0-11). The
[codemod](/guide/upgrading#migrate-the-grammar-props-with-the-codemod) makes the
edit. `LayerDescriptor` is now `MarkLayerDescriptor`.

### `normalize()` returns the post-normalize geom union

`normalize()` replaces five geoms: `histogram` becomes `bar`, `freqpoly` becomes
`line`, `jitter` becomes `point`, and `hline` and `vline` become `rule`. Its
result now has the type `NormalizedSpec`, without these five names. A spec can
use them as before, and the type `PortableSpec` still fits the result.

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

## 0.11 to 0.12

### Manual color domain/range diagnostic code

`validate()` gives the code `color-manual-domain-range` in place of
`scale-manual-domain-range`. Replace the old code where you compare
`error.code`.

## 0.10 to 0.11

### Compose the theme as a child layer

Replace the prop `theme` with a component. Each built-in theme has one, such as
`<ThemeDark />`. `<Theme>` takes a name from a variable, and changes to single
parts. 0.13 removes the prop.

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

`LayerDescriptor` is now `MarkLayerDescriptor`.

### Compose scales as child layers

Replace the prop `scales` with a component for each scale, such as
`<ScaleColorDiscrete />`, or with `<Scale value={…} />`. 0.13 removes the prop.

- A component adds the `type` of the scale to the spec. `<Scale value={…} />`
  keeps the spec as it is.
- If two components set one channel, the last one counts. The chart gives the
  hint `DUPLICATE_SCALE_CHANNEL`.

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

`PlotDiagnostic` has the new codes `DUPLICATE_SCALE_CHANNEL` and
`DUPLICATE_PLOT_LAYER`. A `switch` that covers each `code` needs both.

### Compose coord as a child layer

Replace the prop `coord` with `<CoordFlip />`, `<CoordFixed />`,
`<CoordTransform />`, `<CoordCartesian />`, or `<Coord value={…} />`. 0.13
removes the prop. Of two components, the last one counts, with the hint
`DUPLICATE_PLOT_LAYER`.

### Compose facet as a child layer

Replace the prop `facet` with `<FacetWrap field="g" />`,
`<FacetGrid rows="a" cols="b" />`, or `<Facet wrap={…} />`. 0.13 removes the prop.
`strip` is still an object: `strip={{ position, show }}`. Of two components, the
last one counts, with the hint `DUPLICATE_PLOT_LAYER`.

### Compose labs as a child layer

Replace the prop `labs` with `<Labs title="Sales" x="Quarter" />`. 0.13 removes
the prop. For computed labels, use `<Labs {...labels} />`. Two `<Labs />` with
different keys both count. For the same key, the last one counts, with the hint
`DUPLICATE_MERGE_KEY`.

### Compose guides as child layers

Replace the prop `guides` with a component for each channel. 0.13 removes the
prop.

- `<GuideAxis channel="x" showTicks={false} />`
- `<GuideLegend channel="color" position="bottom" />`
- `<GuideColorbar channel="fill" />`
- `<GuideColorsteps channel="color" />`
- `<GuideNone channel="size" />`
- `<Guides value={…} />` for an object with more than one channel

Of two components for one channel, the last one counts, with the hint
`DUPLICATE_MERGE_KEY`. A component wins over the `guide` of a scale.
`<GuideColorbar />` on a discrete scale throws an error.

### Compose legend as a child layer

Replace the prop `legend` with `<Legend order="sorted" />`. 0.13 removes the
prop. This `order` sorts the entries: `"stable-domain"`, `"present-first-seen"`,
or `"sorted"`. The `order` of `<GuideLegend />` is a number, and it places the
legend among the other legends.

### Migrate the grammar props with the codemod

The codemod in `@ggsvelte/svelte` replaces the seven props. It prints a diff.
With `--write`, it changes the files:

```bash complete
# see what would change
npx ggsvelte-codemod src

# apply it
npx ggsvelte-codemod --write src
```

- It reads the files that import `GGPlot` from `@ggsvelte/svelte`.
- It writes `<Scale value={…} />`, `<Coord value={…} />`, and
  `<Guides value={…} />`, because these keep the spec as it is.
- It places them before the other children, so a component that you wrote still
  wins.
- It does not change a `theme` from a variable. It prints
  `manual change required` with the line.
- Run your formatter after it.

### Diagnostic handlers receive `PlotDiagnostic`

`ondiagnostic` receives a `PlotDiagnostic`: an `InteractionDiagnostic` or a
`DeprecationDiagnostic`. Change the type in a handler that names only
`InteractionDiagnostic`.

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

## 0.8 to 0.9

### Constrain the data rectangle instead of the outer box

Replace the CSS `aspect-ratio` around a chart with `<CoordFixed />`. The CSS sets
the ratio of the whole chart, so the axes and the legend change the ratio of the
panel. `<CoordFixed />` sets the ratio of the panel.

Before:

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

After:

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

A chart with `<CoordFixed />` and the facet scales `"free"`, `"free_x"`, or
`"free_y"` throws an error. Use `"fixed"`.

## 0.7 to 0.8

### Map style semantics instead of precomputing outputs

`size`, `linewidth`, and `alpha` now have a scale, and `shape` and `linetype`
have a fixed set of values. Map the field of the data. Remove a column that holds
a computed radius, width, opacity, or dash.

Before:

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

After:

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

- A style of a discrete or binned field now splits the groups of a line, an area,
  a smooth, an error bar, and a boxplot, as a color does. To keep the groups, map
  `group`.
- For numbers, `shape` and `linetype` need `type: "binned"`.
- A mapped `alpha` replaces the parameter `alpha` of the geom. Set the `range` of
  the scale for a lower opacity.

### Move guide layout into the guide API

A legend without a position moves below the chart if the chart is not wider than 480 px, or if the
panel would be narrower than 320 px. Remove CSS that moves or hides the legend,
and set its position on the component.

Before:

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

After:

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

- `guides` of a spec wins over the `guide` of a scale.
- `guideNone()` removes a guide. `force: true` shows the legend of an identity
  scale, or of a manual scale with one value.

## 0.6 to 0.7

### Choose explicit color/fill families

A color scale with a `domain` now gives a value outside it the color
`unknownValue`. Before, the value had the color of the nearest limit. Set
`oob="squish"` for the old result.

Before:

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

After:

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

- For color steps, use `type: "binned"` with `breaks`.
- A manual scale needs one color for each value of its domain.
- An identity scale reads hex colors, and has no legend by default.
- `scaleColorDate` and `scaleColorDatetime` read dates. Set a parser if the order
  of day and month is not clear.
- `RenderModel.guidePlans` also has plans of the types `discrete`, `colorbar`, and
  `colorsteps`. Check `plan.type === "axis"` before you read the fields of an
  axis.

## 0.5 to 0.6

### Move position transforms before statistics

A log or square root scale now changes the values before the statistics. Smooths,
bins, densities, summaries, and boxplots on such a scale have other results.
Compare these charts. `type: "log"` still validates, and a normalized spec has
`type: "linear", transform: "log10"`.

Before:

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

After:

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

A continuous or binned scale without dates now has a margin of 5% on each side, even with a
`domain`. The `expand` in the example removes it.

### Review limits, zoom, and transformed units

- `domain` limits the data. `oob: "censor"`, the default, removes the values
  outside it before the statistics. `oob: "squish"` moves them to the limit.
- A brush zoom sets the domain, so the statistics use the rows in view.
- Offsets, stack totals, and the `binwidth`, `boundary`, and `center` of
  `stat_bin` have the units of the transformed scale. On a log10 scale,
  `boundary: 0` is the value 1.

### Update scale and interaction inspection

`RenderModel.scales`, `AxisGuidePlan`, and interval selections no longer have the
type `"log"`:

```text fragment
scale type / guide scaleType / interval kind: "linear"
transform: "identity" | "log10" | "sqrt"
```

Discard a saved selection that has `kind: "log"`.

## 0.2 to 0.3

### Replace custom hit indexes with CandidateStore

`buildHitIndex` and the `SceneHitIndex` types are gone. Use `model.candidates`.

Before:

```ts fragment
import { buildHitIndex } from "@ggsvelte/core/dom";

const hitIndex = buildHitIndex(model.scene);
const hit = hitIndex.hitTest(plotX, plotY);
```

After:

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

- `hitTest()` follows the paint order and the edges of the panel.
- `model.candidates.queryRect(...)` returns the ids in a rectangle.
- For a scene without a model, call `buildCandidateStore(scene, { hitTolerance })`
  from `@ggsvelte/core`. The default is 3 px.

## 0.1 to 0.2

The source needs no edit. Svelte must be 5.33.1 or later.

### Optional: shared interaction state with a controller

`createPlotInteraction` shares a selection, a highlight, and a zoom between
charts, controls, and tables. A chart without it works as in 0.1:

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

With a shared controller:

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
[Interactions](/guide/interactions).

### Deprecated type aliases

These names are deprecated since 0.1.0, and still compile:

- `BrushSelection` → `IntervalSelection`
- `TooltipContext` → `PlotInspectionChange`
- `ZoomDomains` → `ReadonlyZoomDomains`
