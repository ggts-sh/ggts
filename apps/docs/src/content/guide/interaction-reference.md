# Interaction reference

Searchable interaction contract. Chart-local state and callbacks by default;
`createPlotInteraction()` shares semantic state across plots and UI.

## Static default

No capture layer, tooltip, selection, or zoom activates until enabled. Unused
tools do not intercept page scroll.

## Capability props

### `inspect`

Use `<Inspect />` (or `<Inspect mode="x" pin />`). Options match the
`<GGPlot>` `inspect` prop: `mode`, `pin`, `maxDistance`, `content`,
`contentMode`, `muteSiblings`, `tooltipTotal`, `crosshair`, and `tooltip`.
Empty `<Inspect />` equals `inspect={true}`.

### Point selection

`select={{ type: "point", multiple: true }}` stores stable datum keys.
Identity defaults to an `id` column or row index; override with
`select={{ type: "point", identity: "…" }}` or `<Inspect identity="…" />`.

### Interval selection

`select={{ type: "interval", mode: "x" | "y" | "xy", persistent: true }}`
enables the Select area tool and emits domain and pixel bounds. In facets, add
`preset: "independent" | "union" | "cross-panel"` to replace one panel, merge
panel selections, or project one domain through compatible panels.

### `zoom`

`zoom={{ mode: "x" | "y" | "xy" }}` enables the Zoom area tool. Reset zoom and
double-click return to natural domains.

### `legendFocus`

Use `<GuideLegend channel="color" focus />` (boolean or `{ preview?: boolean }`)
for discrete legend preview and committed focus on that aesthetic. Host-only,
never a `PortableSpec` / `guideLegend()` field. Set `focus={{ preview: false }}`
to disable hover/focus preview while keeping click, touch, Enter, Space, Escape,
and arrow-key controls. Requires stable datum keys (via `identity` or an `id`
column); continuous ramps stay static.

The `legendFocus` prop on `<GGPlot>` is deprecated since 0.19.0 and applies to
every legend. Use [`focus` on `<GuideLegend>`](/guide/upgrading#legend-focus-on-guidelegend).

### `legendFilter`

Use `<GuideLegend channel="color" filter />` (boolean or
`{ mode?: "exclude" | "include", multiple?: boolean }`) for data-changing
checkboxes on that aesthetic's discrete legend. Host-only, never a
`PortableSpec` / `guideLegend()` field. It filters rows before facets, stats,
scales, and rendering while preserving the full legend catalog and categorical
color identity. Typed clauses arrive via `onlegendfilter`. Independent of
presentation-only `GuideLegend` `focus`.

The `legendFilter` prop on `<GGPlot>` is deprecated since 0.19.0 and applies to
every legend. Use [`filter` on `<GuideLegend>`](/guide/upgrading#legend-filter-on-guidelegend).

## Controlled tool

`tool` controls the active `"inspect"`, `"point"`, `"select-area"`, or
`"zoom-area"` mode when a chart enables conflicting gestures (such as interval
selection and brush zoom). `GGPlot` renders no built-in tool rail; bind `tool`
to external controls when your UI switches modes.

:::code

```tsx fragment
import { GGPlot, Inspect, type InteractionTool } from "@ggts-sh/react";
import { useState } from "react";

export function ControlledChart() {
  const [activeTool] = useState<InteractionTool>("select-area");

  return (
    <GGPlot data={data} select={{ type: "interval" }} zoom={{ mode: "xy" }} tool={activeTool}>
      <Inspect />
    </GGPlot>
  );
}
```

```svelte fragment
<script lang="ts">
  import { GGPlot, Inspect, type InteractionTool } from "@ggts-sh/svelte";

  let activeTool = $state<InteractionTool>("select-area");
</script>

<GGPlot
  {data}
  select={{ type: "interval" }}
  zoom={{ mode: "xy" }}
  tool={activeTool}
>
  <Inspect />
</GGPlot>
```

:::

Without `tool`, point selection defaults to `"point"` (hover inspects
when `<Inspect>` is enabled), interval selection defaults to `"select-area"`,
and zoom defaults to `"zoom-area"`. An unavailable `tool` emits
`INTERACTION_TOOL_UNAVAILABLE` and falls back to the chart default. The active
tool stays local to one chart; shared controllers coordinate data semantics,
not UI modes.

## Shared controller

`createPlotInteraction<Key>({ onchange? })` returns a reactive
`PlotInteractionController<Key>`. Pass it via `interaction` and name the
semantic channels with the required `interactionScope={{ keys, x?, y? }}`;
controlled plots never fall back to a generic scope or infer x/y channel names
from encodings. Controlled zoom requires a scope for every active channel (x,
y, or both).

- Reads: `selected(scope)`, `emphasized(scope)`, `intervals(scope)`,
  `isSelected(key, scope)`, `zoom(scope)`, `snapshot`, and `revision`.
- Selection: `setSelection`, `toggleSelection`, and `clearSelection`.
- Presentation: `setEmphasis` and `clearEmphasis`.
- Facet intervals: `setInterval`, `clearInterval`, and `clearIntervals`.
- Domains: `setZoom` and `resetZoom` for finite numeric x/y pairs.
- Data replacement: `reconcileKeys(validKeys, { scope })` removes selected or
  emphasized keys that no longer exist.

Scopes are application-level names. Reuse a key scope where keys identify the
same rows, and reuse x/y scopes where data domains are compatible. Every
mutation returns one immutable transition or `null` for a no-op. Passive
consumers never republish controller state, preventing linked-view feedback
loops. Do not mutate the controller inside its synchronous `onchange` callback;
schedule a later state update. See the
[linked views example](/examples/interaction/linked-views).

## Identity

`identity` is a field name or accessor returning a unique stable `PropertyKey`
datum key. Set it on `<Inspect>`, `select`, `createPlotInteraction()`, or
`<GGPlot>` (the legacy `key` prop on `<GGPlot>` is deprecated). Public events
expose semantic datum keys, aggregate `sourceKeys`, and `lineageCount`, never
renderer indices.

## Events

### `oninspect`

Receives `PlotInspection`: `change` with transient or pinned focus and members,
or `clear`. A `change` carries the resolved `mode`, `panelId`, and `axisLabels`.
In modes `x` and `y`, it carries `axisValue`. Each member has `key`, `row`,
`sourceKeys`, `lineageCount`, `layerIndex`, `panelId`, `fields`, and `anchor`
(mark position in plot pixels).

### `onselect`

Receives `PlotSelection`. Point selection emits `end` and `clear`. Interval
selection emits `start`, `change`, `end`, and `clear`, with `mode`, `panelId`,
`domain`, `pixels`, `keys`, and `lineageCount`.

### `onzoom`

Receives `ZoomEvent`: `end` with domains or `clear` with null domains.

### `onlegendfocus`

Receives `LegendFocusEvent`: a transient or committed `change` carrying the raw
encoded value, formatted label, scale channel, and stable datum keys, or a
`clear` event. `oninteraction` receives the same object.

### `onlegendfilter`

Receives `LegendFilterEvent`: a `change` with one typed `LegendFilterClause`,
`remove` when the clause field leaves the chart, or `clear` with
`clause: null`. `oninteraction` receives the same object.

### `oninteraction`

Receives the same discriminated `PlotInteractionEvent` union emitted by the
focused callbacks. Narrow on `type` and `phase`.

### `ondiagnostic`

Receives structured `PlotDiagnostic` objects (`InteractionDiagnostic` or
`DeprecationDiagnostic`) with `severity`, `code`, `message`, `prop`,
`suggestions`, and `docUrl`. Deprecation diagnostics carry `since` and
`removeIn`.

:::code

```tsx fragment
<GGPlot
  data={data}
  ondiagnostic={(diagnostic) =>
    console.warn(diagnostic.code, diagnostic.message, diagnostic.suggestions)
  }
/>
```

```svelte fragment
<GGPlot
  {data}
  ondiagnostic={(diagnostic) =>
    console.warn(diagnostic.code, diagnostic.message, diagnostic.suggestions)}
/>
```

:::

Every event carries `source`: `pointer`, `keyboard`, `touch`, or `programmatic`.

## Diagnostics

{{interactionDiagnostics}}

## Accessibility

When interaction is enabled, the plot surface is named and keyboard focusable.
Arrow keys or brackets traverse data; Enter or Space pins inspection, toggles
point selection, or sets area corners; Delete or Backspace clears point or
interval selection; double-click resets zoom; Escape dismisses inspection or
cancels a draft brush. A polite live region announces concise state while
pinned HTML remains labelled, navigable DOM. Render external mode switches,
reset buttons, or numeric domain inputs outside the chart and drive `tool`,
`setZoom()`, `resetScales()`, or `createPlotInteraction()`.
