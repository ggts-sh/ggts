# Interactions

Charts remain static until you enable an interaction. Every capability supports pointer, touch, and
keyboard input.

| To let a reader                   | Add                                      | Event            |
| --------------------------------- | ---------------------------------------- | ---------------- |
| Read the values of a mark         | `<Inspect />`                            | `oninspect`      |
| Select marks                      | `select="point"`                         | `onselect`       |
| Select an area                    | `select="interval"`                      | `onselect`       |
| Zoom into an area                 | `zoom`                                   | `onzoom`         |
| Highlight a group from the legend | `<GuideLegend channel="color" focus />`  | `onlegendfocus`  |
| Hide a group from the legend      | `<GuideLegend channel="color" filter />` | `onlegendfilter` |

React and Svelte share these names. The [interaction reference](/guide/interaction-reference) lists
every option, event, and diagnostic.

## Inspection

`<Inspect />` adds a tooltip, crosshair, and keyboard stepping across marks. Click or Enter pins the
tooltip.

:::code

```tsx fragment
<GGPlot data={data} aes={{ x: "date", y: "value", color: "series" }}>
  <GeomLine />
  <Inspect mode="x" />
</GGPlot>
```

```svelte fragment
<GGPlot {data} aes={{ x: "date", y: "value", color: "series" }}>
  <GeomLine />
  <Inspect mode="x" />
</GGPlot>
```

:::

| `mode`  | The tooltip shows                                 |
| ------- | ------------------------------------------------- |
| `auto`  | Default. Picks `x` for lines and `exact` for bars |
| `exact` | Mark under the pointer                            |
| `x`     | One value per series at the nearest x             |
| `y`     | One value per series at the nearest y             |
| `xy`    | Mark nearest to the pointer                       |

Keep `auto` or `exact` for bars, box plots, violins, and intervals.

- `inspect={false}` on a layer ignores its marks during inspection (for labels and backgrounds).
- `maxDistance` sets the maximum pointer-to-mark distance in CSS pixels.
- `muteSiblings` dims non-active marks.
- `tooltipTotal="bottom"` appends the total of a stack.
- `crosshair` configures guide lines, and `tooltip={false}` keeps crosshair guides alone.

Pass `content` to render a custom tooltip.

:::code

```tsx fragment
<GGPlot data={data} aes={{ x: "date", y: "value" }}>
  <GeomPoint />
  <Inspect content={(inspection) => <strong>{String(inspection.focus.row?.name)}</strong>} />
</GGPlot>
```

```svelte fragment
<GGPlot {data} aes={{ x: "date", y: "value" }}>
  <GeomPoint />
  <Inspect>
    {#snippet content(inspection)}
      <strong>{inspection.focus.row?.name}</strong>
    {/snippet}
  </Inspect>
</GGPlot>
```

:::

When a tooltip contains buttons or links, set `contentMode="interactive"` so keyboard focus can enter
a pinned tooltip.

## Identity

ggts tracks each row across renders by its datum key. The default key reads the `id` column, falling
back to the row index (which shifts on sort or filter). `identity` names another column or accessor.

```tsx fragment
<Inspect identity="year" />
```

`select={{ type: "point", identity: "year" }}` and `createPlotInteraction({ identity: "year" })` take
the same option. Every key must be unique; ggts reports missing or repeated keys to `ondiagnostic`.

## Point and interval selection

Point selection returns the datum keys of selected rows. Interval selection returns data-space ranges
and the datum keys inside the rectangle.

:::code

```tsx fragment
<GGPlot
  data={data}
  aes={{ x: "x", y: "y" }}
  select={{ type: "interval", mode: "x" }}
  onselect={(event) => {
    if (event.mode !== "point" && event.phase === "end") {
      console.log(event.domain);
    }
  }}
>
  <GeomPoint />
</GGPlot>
```

```svelte fragment
<GGPlot
  {data}
  aes={{ x: "x", y: "y" }}
  select={{ type: "interval", mode: "x" }}
  onselect={(event) => {
    if (event.mode !== "point" && event.phase === "end") {
      selectedDomain = event.domain;
    }
  }}
>
  <GeomPoint />
</GGPlot>
```

:::

`select={{ type: "point", multiple: true }}` enables multi-point selection. In faceted charts,
`preset` sets how an interval spans panels.

| `preset`      | Effect                                                          |
| ------------- | --------------------------------------------------------------- |
| `independent` | Default. A new interval replaces the interval in the same panel |
| `union`       | Each panel keeps its interval, and the event merges the keys    |
| `cross-panel` | One interval applies across compatible panels                   |

See [interval selection and zoom](/examples/interaction/brush-zoom) and
[intervals in facets](/examples/interaction/facet-intervals).

## Brush zoom

`zoom` lets readers drag a rectangle to zoom; `zoom={{ mode: "x" }}` locks y. Double-click or call
`resetScales()` on the component instance to restore natural domains. The semantic viewport maps panel
pixels to data values and emits the new domains.

```tsx fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy" }} zoom={{ mode: "x" }}>
  <GeomPoint />
</GGPlot>
```

When both interval selection and zoom are enabled, one drag cannot trigger both. Bind `tool` to
`"select-area"` or `"zoom-area"` from external controls. Faceted charts do not support zoom.

## Legend focus

`focus` on `GuideLegend` turns each legend entry into a button. Hover previews the group and click
commits it. Other groups dim while data, scales, and colors stay unchanged. Escape clears focus.
`GuideColorsteps` accepts the same prop. See the [example](/examples/interaction/legend-focus).

```tsx fragment
<GuideLegend channel="color" focus />
```

## Legend filtering

`filter` adds a checkbox per group. Hidden groups leave the data before facets, stats, and scales
compute, updating trend lines while preserving each group's color. See the
[example](/examples/interaction/legend-filter).

```tsx fragment
<GuideLegend channel="color" filter={{ multiple: false }} />
```

With `multiple: false`, clicking shows one group and hides the others.

## Shared controlled state

`createPlotInteraction` holds selection, emphasis, and zoom outside the chart. Charts sharing a
controller and scope display the same selection.

:::code

```tsx fragment
import { createPlotInteraction, GeomPoint, GGPlot } from "@ggts-sh/react";
import { useSyncExternalStore } from "react";

const interaction = createPlotInteraction<string>();
const scope = { keys: "penguin" };
const link = { select: "point", interaction, interactionScope: scope } as const;

export function LinkedCharts() {
  useSyncExternalStore(
    interaction.subscribe,
    () => interaction.snapshot,
    () => interaction.snapshot,
  );
  return (
    <>
      <GGPlot data={data} aes={{ x: "flipper", y: "mass" }} {...link}>
        <GeomPoint />
      </GGPlot>
      <GGPlot data={data} aes={{ x: "bill", y: "mass" }} {...link}>
        <GeomPoint />
      </GGPlot>
      <button onClick={() => interaction.clearSelection({ scope })}>
        Clear {interaction.selected(scope).length} rows
      </button>
    </>
  );
}
```

```svelte fragment
<script lang="ts">
  import { createPlotInteraction, GeomPoint, GGPlot } from "@ggts-sh/svelte";

  const interaction = createPlotInteraction<string>();
  const scope = { keys: "penguin" };
  const link = { select: "point", interaction, interactionScope: scope } as const;
  const selected = $derived(interaction.selected(scope));
</script>

<GGPlot {data} aes={{ x: "flipper", y: "mass" }} {...link}>
  <GeomPoint />
</GGPlot>
<GGPlot {data} aes={{ x: "bill", y: "mass" }} {...link}>
  <GeomPoint />
</GGPlot>
<button onclick={() => interaction.clearSelection({ scope })}>
  Clear {selected.length} rows
</button>
```

:::

`scope` names what datum keys represent. Reuse a `keys` name across charts whose keys identify the
same rows. To share zoom, name each axis: `{ keys: "penguin", x: "flipper-mm" }`.

Hover, selection, and legend focus drive the semantic projection without changing scales or stats.
Events fire on the chart the reader interacted with. After replacing data, call
`reconcileKeys(keys, { scope })` to drop keys that no longer exist. See
[linked views](/examples/interaction/linked-views).

## Events

`oninteraction` receives every event. Each event carries `type`, `phase`, and `source` (`pointer`,
`keyboard`, `touch`, or `programmatic`).

| Callback         | Phases                            | Main fields                                    |
| ---------------- | --------------------------------- | ---------------------------------------------- |
| `oninspect`      | `change`, `clear`                 | `focus`, `members`, `axisLabels`, `state`      |
| `onselect`       | `start`, `change`, `end`, `clear` | `keys`, and for an interval `domain`, `pixels` |
| `onzoom`         | `end`, `clear`                    | `domains`                                      |
| `onlegendfocus`  | `change`, `clear`                 | `value`, `label`, `keys`, `state`              |
| `onlegendfilter` | `change`, `remove`, `clear`       | `clause`                                       |

`focus` and `members` carry the source `row`, its `key`, and mapped `fields`. Aggregate marks such as
counted bars have `row: null`, with `sourceKeys` and `lineageCount` identifying the contributing rows.

## Keyboard and screen readers

| Key                 | Action                                              |
| ------------------- | --------------------------------------------------- |
| Arrow keys          | Move from mark to mark                              |
| Enter or Space      | Pin tooltip, select mark, or set a rectangle corner |
| Delete or Backspace | Clear selection                                     |
| Escape              | Close tooltip or cancel rectangle                   |

Screen readers announce each focused mark. `ariaLabel` names the chart; without it, the title serves
as the accessible name.
