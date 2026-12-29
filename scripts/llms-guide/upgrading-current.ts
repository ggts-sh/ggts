/**
 * Current-era upgrade guidance (latest releases, 0.38 onward).
 */

export const UPGRADING_CURRENT_MD = `# Upgrade guide

One section per released 0.x transition, newest first. Each heading is a
stable anchor that changesets and release notes link to. Pre-1.0, breaking
changes ride minor releases; every deprecation or removal ships with a
migration note here.

## Five-minute path

- Check that linked \`@ggts-sh/*\` packages (\`spec\`, \`core\`, \`compose\`, \`react\`, \`svelte\`, \`cli\`, \`skill\`) resolve to one compatible release.
- Read only the adjacent transition sections needed for the installed version.
- Apply the before/after source change backed by the migration fixtures.
- Run strict type, build, render, and visual checks before deploying.
- Follow a stable diagnostic anchor if blocked; roll package versions back together if needed.

The accepted lifecycle and deprecation policy remains in
[Lifecycle and editions](/guide/lifecycle#lifecycle-tags); this page applies it
rather than creating a second policy.

## 0.63 to 0.64

### Opt-in facet, coord-transform, and polar registration

Facet partitioning/layout (including strip contrast), post-stat coordinate
transform projection/tessellation, and polar/radial coordinate projection live
behind three idempotent registration calls exported from \`@ggts-sh/core\`,
\`@ggts-sh/core/headless/register\`, \`@ggts-sh/svelte\`, \`@ggts-sh/svelte/lean\`,
\`@ggts-sh/react\`, and \`@ggts-sh/react/lean\`:

- \`registerFacets()\` installs facet wrap/grid partitioning, panel layout,
  free-scale axis sharing, strip measurement, and strip contrast diagnostics.
- \`registerCoordTransform()\` installs post-stat coordinate transform
  projection and adaptive path/segment tessellation.
- \`registerPolar()\` installs polar/radial projection, annular sector
  geometry, radial panel scale remapping, and calls \`registerCoordTransform()\`.

Default entries (\`registerBasic()\`, \`registerAll()\`, \`@ggts-sh/core/render\`,
\`@ggts-sh/svelte\`, and \`@ggts-sh/react\`) call all three. On
\`@ggts-sh/core/headless\`, \`@ggts-sh/svelte/lean\`, and \`@ggts-sh/react/lean\`,
spec-driven callers using facets, \`coordTransform()\`, or polar/radial
coordinates call the matching register function at startup. Direct
\`buildPanelCoordProjector(scales, { type: "radial" })\` callers require
\`registerPolar()\`. On Svelte and React lean entries, \`<FacetWrap>\`,
\`<FacetGrid>\`, \`<Facet>\`, \`<CoordPolar>\`, and \`<CoordRadial>\`
self-register on import; on Svelte, \`<CoordTransform>\` self-registers too
(React exposes \`<Coord>\` without self-registration).

### Non-date React scale components stop installing Temporal formatting

Non-date scale components in \`@ggts-sh/react\` and \`@ggts-sh/react/lean\`, such
as \`<ScaleColorBrewer>\` and \`<ScaleXLog10>\`, do not call
\`installTemporalWithoutPolyfill()\` on import. This matches \`@ggts-sh/svelte\`,
where temporal scale components install temporal support.

Without a temporal runtime:

- ISO/UTC date columns without an explicit parser, non-UTC \`timezone\`, or
  custom temporal formatting keep the lean UTC path.
- Explicit temporal \`parse\` options and non-UTC \`timezone\` values throw.
- Position axes skip calendar \`dateBreaks\`, \`dateMinorBreaks\`, and
  \`dateLabels\` planning; color and style temporal \`labels\` emit
  \`invalid-label-format\` and fall back to default time tick formatting.

Apply one of these updates when a chart needs temporal parsing or calendar
axis formatting without a temporal scale component (such as \`<ScaleXDate>\`):

- Render a temporal scale component such as \`<ScaleXDate>\`,
- Call \`installTemporal()\` from \`@ggts-sh/react\` (or \`registerAll()\`, or
  \`import "@ggts-sh/core/temporal"\`) before mounting the chart, or
- Install \`@ggts-sh/core\` and call \`installTemporalWithoutPolyfill()\` when
  dates use UTC.

\`\`\`ts fragment
import { installTemporal } from "@ggts-sh/react";

installTemporal();
\`\`\`

## 0.60 to 0.61

### Live SVG patching API and RectsBatch field removal

The following experimental \`@ggts-sh/core\` and \`@ggts-sh/core/svg-live\` surfaces changed:

- \`RectsBatch\` removes the unused \`fillPaint\`, \`strokePaint\`, and \`glow\`
  fields (they were never rendered for rect batches). Remove any references to
  those fields when constructing or reading \`RectsBatch\`.
- \`@ggts-sh/core/svg-live\` exports \`createElements\` (Trusted-Types-safe SVG
  element construction) and \`applyBatchFocusMask\` (minimal-move
  \`data-gg-focused\` focus-order raising with \`opacity\` attributes).
- \`LiveSvgOptions\` adds optional \`adopt?: SVGSVGElement | boolean\` for SSR
  hydration adoption; \`LiveSvgHandle\` adds
  \`applyMasks(masks: readonly (BatchInteractionMask | null)[]): void\` and an
  optional \`masks\` parameter on \`update(next, masks?)\`.

### Opaque LegendEntryKeyIndex and shared legend modules

The following experimental legend interaction surfaces changed:

- \`@ggts-sh/compose\` now exports \`resolveLegendCapabilities\`,
  \`resolveLegendFocusCapability\`, \`resolveLegendFilterCapability\`,
  \`filterEntriesByChannels\`, \`legendMatchesChannels\`,
  \`isLegendFocusPropEnabled\`, and \`isLegendFilterPropEnabled\`.
  \`LegendFilterLayerValue\` and React \`GuideLegend\` / \`GuideColorsteps\`
  \`filter.mode\` types narrow from \`string\` to \`"include" | "exclude"\`, and
  invalid runtime filter modes throw \`TypeError\`.
- \`@ggts-sh/core/interaction\` replaces string-keyed legend index helpers
  (\`legendIdentityKey\` and \`keysForLegendEntry\`; internal \`legendEntryKeys\` in
  \`legend-focus.ts\` is also removed) with an opaque \`LegendEntryKeyIndex\`
  returned by \`buildLegendEntryKeyIndex\` and \`buildLegendEntryKeyIndexForPlot\`. Use \`index.keysFor(identity)\` and
  \`sameLegendEntryIdentity(left, right)\` instead of \`"\${scale}:\${entryIndex}"\`
  strings.
- \`@ggts-sh/core/interaction\` adds shared legend target geometry
  (\`resolveLegendTargetRect\`, \`legendTargetAriaLabel\`,
  \`shouldRevealClearControl\`, \`CLEAR_HIDE_DELAY_MS\`, \`LEGEND_PADDING\`,
  \`LEGEND_TITLE_HEIGHT\`, \`LEGEND_ROW_HEIGHT\`, \`LEGEND_STEP_HEIGHT\`,
  \`LEGEND_MIN_TARGET_SIZE\`), legend filter transitions
  (\`legendValueToken\`, \`hasScaledConstantEntry\`, \`filterFieldFor\`,
  \`activeLegendFilterBindings\`, \`computeFilterableLegendEntries\`,
  \`resolveLegendFilterOptions\`, \`resolveLegendFilterToggle\`,
  \`resolveLegendFilterReset\`, \`reconcileLegendFilterCapabilityAndMode\`,
  \`reconcileLegendFilterCatalogs\`, \`reconcileLegendFilterClause\`,
  \`collectLegendFilterCatalogs\`, \`stepBin\`, \`stepFilterCatalog\`), legend
  focus transitions and routing (\`legendFocusChangeEvent\`,
  \`hasImplicitStepsPreviewLegend\`, \`IMPLICIT_STEPS_INSPECT_CONFIG\`,
  \`NO_EMPHASIS\`, \`reconcileLegendPreview\`, \`resolveLegendEmphasisKeys\`,
  \`resolveLegendPreviewKeysDecision\`, \`planLegendCommittedReconcile\`,
  \`planLegendFocusDisabledClear\`, \`planLegendRovingFocusSync\`,
  \`resolveLegendKeyAction\`, \`resolveLegendPointerUpAction\`,
  \`resolveLegendClickAction\`, \`resolveLegendClearControlSource\`,
  \`shouldClearLegendPreviewOnBlur\`, \`shouldRenderInteractionLiveRegion\`,
  \`resolveLegendCommitAction\`, \`resolveLegendPreviewDismissAction\`,
  \`shouldEmitLegendFocusClear\`), and \`legendStepOfRow\` /
  \`binnedScaleForSlot\` / \`isValueInStepEntry\`.
- \`PlotDatum\` now carries explicit optional \`runId?: number\` provenance,
  replacing the hidden module-global \`runIds\` WeakMap.
- \`@ggts-sh/svelte\` removes all legend and status-chrome \`z-index\`
  declarations, renders \`<LegendTargets>\` after \`<CaptureSurface>\`, and
  places \`<fieldset class="gg-legend-filters">\` in normal document flow
  outside \`.gg-plot-root\` without a fixed bottom margin.

Before:

\`\`\`ts fragment
import {
  buildLegendEntryKeyIndexForPlot,
  keysForLegendEntry,
  legendIdentityKey,
} from "@ggts-sh/core/interaction";

const index = buildLegendEntryKeyIndexForPlot({ model, semanticKey });
const keys = keysForLegendEntry(index, entry.identity);
const raw = index.get(legendIdentityKey(entry.identity));
\`\`\`

After:

\`\`\`ts fragment
import {
  buildLegendEntryKeyIndexForPlot,
  sameLegendEntryIdentity,
} from "@ggts-sh/core/interaction";

const index = buildLegendEntryKeyIndexForPlot({ model, semanticKey });
const keys = index.keysFor(entry.identity);
const same = sameLegendEntryIdentity(pressedIdentity, entry.identity);
\`\`\`

### CandidateStore contract and StaticQuadtree move

The following experimental \`@ggts-sh/core\` contracts changed:

- \`StaticQuadtree\` is no longer exported from \`@ggts-sh/core/dom\`. It moved
  to an internal pure-math module in \`@ggts-sh/core\`.
- \`lineagesOf(ids: Uint32Array): Uint32Array\` is now required on
  \`CandidateStore\` (including \`RELEASED_CANDIDATE_STORE\`), and
  \`queryLineages(rect, mode): Uint32Array\` is now required on
  \`SemanticViewportPanel\`.
- \`CandidateStore.dispose()\` now sets \`epoch\` to \`-1\` (matching
  \`RELEASED_CANDIDATE_STORE\`) whether called before or after first build.
- \`normalizeInteractionConfig()\` (also re-exported by \`@ggts-sh/svelte\`) no
  longer emits \`maxDistance: -Infinity\` when \`mode: "auto"\` omits
  \`maxDistance\`. It returns \`maxDistance: 24\` and \`unboundedAutoX: true\`.
  \`ResolvedInteractionConfig\` in \`@ggts-sh/core/interaction\`,
  \`@ggts-sh/svelte\`, and \`@ggts-sh/react\` includes the optional
  \`unboundedAutoX\` field. Pass \`unboundedAutoX: true\` directly to
  \`CandidateStore.nearest()\` or \`SemanticViewportPanel.nearest()\` when
  calling them without \`normalizeInteractionConfig()\`; with \`mode: "auto"\`,
  \`unboundedAutoX: true\` lifts only the x-axis limit inside the panel and
  caps other modes at \`24\` px (overriding \`maxDistance\`, except \`NaN\`
  still returns \`null\`).

### Replace trainZoomBaseline with prepareZoomPipeline

\`trainZoomBaseline\` is removed from \`@ggts-sh/core\`. Use
\`prepareZoomPipeline(spec, options)\` to reuse the unzoomed run across zoom
steps and resets. \`prepareZoomPipeline\` and its returned \`zoomed\` argument
accept \`SpecInput | PortableSpec\`, and \`options\` accepts all \`RunOptions\`
except \`width\`, \`height\`, \`baselineDomains\`, and \`baselineScales\`. The
size function returned by both \`preparePipeline\` and \`prepareZoomPipeline\`
also accepts optional \`measureText\` and \`canvasThreshold\` overrides per
call.

\`TrainResult\` from \`trainDiscrete\` now includes required
\`hasLatchedWarning: boolean\`, and \`ColorScale\` includes optional
\`hasLatchedWarning?: boolean\`.

Before:

\`\`\`ts fragment
import { preparePipeline, trainZoomBaseline } from "@ggts-sh/core";

const baseline = trainZoomBaseline(spec, options);
const model = preparePipeline(zoomedSpec, { ...options, ...baseline(committed) })(size);
\`\`\`

After:

\`\`\`ts fragment
import { prepareZoomPipeline } from "@ggts-sh/core";

const run = prepareZoomPipeline(spec, options);
const model = run(zoomedSpec, committed)(size);
\`\`\`

## 0.59 to 0.60

### Time zones without a date scale component in React

A scale component of \`@ggts-sh/react\` that has no dates, such as
\`<ScaleColorBrewer>\`, no longer adds the Temporal polyfill. A chart needs a
change only if all of these are true:

- The chart sets a time zone other than UTC. It does this in the \`timezone\`
  prop of a scale component without dates, such as \`<ScaleColorContinuous>\`,
  or in the \`spec\` prop.
- The application uses no date scale component, such as \`<ScaleXDate>\`.
- The chart must run in a browser that has no native \`Temporal\`.

Call \`installTemporal()\` once before you mount the chart. Without this call,
the chart throws an error that says that the time zone needs \`Temporal\`.

\`\`\`ts fragment
import { installTemporal } from "@ggts-sh/react";

installTemporal();
\`\`\`

### Selectors for axes and legends in Svelte

The chart of \`@ggts-sh/svelte\` now draws its axes, grid, strips, and legends
with the SVG text renderer of \`@ggts-sh/core\`. Only CSS and tests that select
these elements can need a change:

- In a legend with circle keys, the class \`gg-legend-key\` is now on the group
  around the circle. Replace \`circle.gg-legend-key\` with
  \`.gg-legend-key circle\`.
- The elements are now inside a \`<g>\` element without attributes. Replace a
  child selector, such as \`svg > .gg-legend\`, with a descendant selector, such
  as \`svg .gg-legend\`.
- Positions have two decimals, as in \`renderToSVGString()\`.

## 0.57 to 0.58

### Data keys resolve by row number

This change affects only code that calls \`resolveSemanticKeys\` or
\`resolveSemanticKeysForPlot\` from \`@ggts-sh/core/interaction\`. Charts need
no change.

- \`priorKeys\` is now a \`Map\` from row number to key. Before, its keys were
  texts.
- The inputs \`rowIdentity\`, \`dataToken\`, and \`specToken\` are gone. Pass a
  new \`Map\` when you replace the data or the spec.

## 0.56 to 0.57

### The tooltip follows the pointer

The tooltip card in \`@ggts-sh/svelte\` and \`@ggts-sh/react\` follows the
pointer. Before, it stayed at the mark. For the keyboard and touch it stays
beside the mark. Most charts need no change. Check these cases:

- **Browsers:** the card uses the Popover API, which needs Chrome 114,
  Firefox 125, or Safari 17. A simulated DOM for tests needs this API too.
- **Custom styles:** the card is in the browser top layer with
  \`position: fixed\`. Remove rules that give \`.gg-tooltip\` a position or a
  \`z-index\`. A container with \`overflow: hidden\` no longer clips the card.
- **Bars, columns, and histograms:** each bar has a hit area that fills its
  part of the panel, in the inspect modes \`auto\`, \`exact\`, and \`x\`.
  \`maxDistance\` does not limit it, and \`oninspect\` now fires there too.
  The mode \`xy\` and bars in a radial coordinate are not changed. In
  \`@ggts-sh/react\`, a click with \`select="point"\` selects the bar that the
  tooltip shows.
- **Touch:** a second tap on the same mark closes the pinned tooltip.
- **\`<Tooltip>\` in \`@ggts-sh/svelte\`:** \`width\` and \`height\` are the size of
  the scene, and the parent of the component must be the plot root. The new
  \`pointer\` prop takes scene coordinates. Without it, the card stays at the
  mark.

## 0.51 to 0.52

### Removed the built-in tool rail

\`<GGPlot>\` in \`@ggts-sh/svelte\` and \`@ggts-sh/react\` no longer renders a
built-in tool rail (\`.gg-tool-rail\` / \`.gg-plot-controls\`) or inline
bounds-editor form (\`.gg-bounds-editor\`). The following exports are removed
from \`@ggts-sh/core/interaction\`: \`shouldShowToolRail\`,
\`ShowToolRailInput\`, \`boundsEditorInputForScale\`, \`BoundsEditorInput\`,
\`BoundsEditorInputForScaleOptions\`, \`formatBoundsDraft\`,
\`validateBoundsDraft\`, \`BoundsDraft\`, \`BoundsDraftErrors\`,
\`BoundsDraftValidation\`, \`BoundsAxis\`, \`BoundsAction\`,
\`BoundsInputSource\`, and \`PreciseBoundsApplyEvent\`.

Direct gestures now work without switching modes first:

- Combining \`<Inspect />\` with \`select="point"\` keeps hover tooltips active
  while clicks and Enter toggle point selection.
- \`select="interval"\` and \`zoom\` arm immediately on drag without clicking a
  toolbar button.
- Press \`Delete\` or \`Backspace\` on the focused chart to clear the active
  selection when point or interval selection mode is active; double-click to
  reset brush zoom.
- When a chart needs mode tabs, clear/reset buttons, or numeric range inputs,
  render them in application UI and bind \`tool\`, \`resetScales()\`,
  \`setZoom()\`, or \`createPlotInteraction()\`.

\`\`\`svelte fragment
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
\`\`\`

\`\`\`svelte fragment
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
\`\`\`

## 0.44 to 0.45

### Removed the \`magma\` sequential scheme

\`magma\` is gone from the sequential scheme registry because its ramp was a
near-duplicate of \`inferno\`. \`inferno\` is unchanged and remains the
replacement. No alias is registered: a spec or helper that still names
\`magma\` fails validation, so change every use rather than relying on a
deprecation shim.

\`\`\`json fragment
// Before
{
  "scales": { "color": { "type": "sequential", "scheme": "magma" } }
}
\`\`\`

\`\`\`json fragment
// After
{
  "scales": { "color": { "type": "sequential", "scheme": "inferno" } }
}
\`\`\`

The viridis-family constructors take the same names: replace
\`option: "magma"\` with \`option: "inferno"\` in \`scaleColorViridisC()\`,
\`scaleColorViridisD()\`, \`scaleColorViridisB()\` and their fill equivalents.
Ordinal scales that sampled \`magma\` take the same substitution. The removed
name is also gone from \`SEQUENTIAL_SCHEME_NAMES\`, so typed code that indexes
the registry needs the same edit.

## 0.42 to 0.43

### ggsvelte is now ggts

The seven packages move from \`@ggsvelte/*\` to \`@ggts-sh/*\`. The repository
is \`ggts-sh/ggts\` and the documentation is at [ggts.sh](https://ggts.sh).
The old npm versions remain available. PortableSpec JSON, appearance editions,
builder names, and grammar semantics keep their existing contracts.

Install the packages your application imports, keeping all seven on the same
release. For example, a Svelte application with the local agent feedback loop:

\`\`\`sh complete
npm uninstall @ggsvelte/svelte @ggsvelte/core @ggsvelte/cli @ggsvelte/skill
npm install @ggts-sh/svelte @ggts-sh/core
npm install --save-dev @ggts-sh/cli @ggts-sh/skill
\`\`\`

Use \`@ggts-sh/react\` for a React application. Core and spec can run without
installing either framework. Update imports from \`@ggsvelte/spec\`,
\`@ggsvelte/core\`, \`@ggsvelte/compose\`, \`@ggsvelte/react\`, and
\`@ggsvelte/svelte\` to the matching \`@ggts-sh/*\` package.

Teaching datasets now live at \`@ggts-sh/core/data\`; install core directly
when importing them. \`@ggts-sh/svelte/data\` remains a compatibility re-export.

Replace \`ggsvelte-render chart.json\` with \`ggts render chart.json\`:

\`\`\`sh complete
npm exec -- ggts check chart.json
npm exec -- ggts render chart.json > chart.svg
\`\`\`

Both commands retain JSON Lines diagnostics on stderr and the existing exit
classes. \`check\` runs the rendering checks without writing SVG. The Svelte
migration executable is now \`ggts-codemod\`.

Point agent instructions at \`node_modules/@ggts-sh/skill/SKILL.md\`. The
skill name is now \`ggts\`. Replace any copied skill directory with the new
package contents; dependency upgrades do not refresh a copy. One skill covers
the shared grammar and routes to React or Svelte references.

Keep the updated lockfile, then typecheck, build, render, and verify chart
interactions in a browser. The [complete quickstarts](/guide/getting-started)
and [agent workflow](/guide/agents) exercise the new package names.

Earlier sections describe the pre-rename releases; old names in those notes
refer to the packages published at that time.

## 0.38 to 0.39

### Explicit Temporal registration for spec-driven charts

\`GGPlot\` no longer installs \`@js-temporal/polyfill\` when its module loads.
The numeric scatter fixture drops 59.5 KB gzip as a result.

Temporal scale children such as \`<ScaleXDate>\`, \`<ScaleYDatetime>\`, and
\`<ScaleColorDate>\` install full Temporal parsing and guide planning, so
component-composed temporal charts need no source change. ISO strings with no
explicit temporal options keep the lean UTC inference path.

Charts driven through \`spec\` or \`layers\` have no temporal child to install
the runtime. Call \`installTemporal()\` once before mounting when those charts
use an explicit temporal parser, timezone, date interval, or full Temporal
guide planning. \`registerAll()\` includes the same install.

\`\`\`svelte fragment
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
\`\`\`

`;
