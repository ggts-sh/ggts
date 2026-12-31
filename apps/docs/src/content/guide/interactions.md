# Interactions

A chart is static until you turn on an interaction. Each interaction works with a pointer, with touch,
and from the keyboard.

| To let a reader                   | Add                                      | Event            |
| --------------------------------- | ---------------------------------------- | ---------------- |
| Read the values of a mark         | `<Inspect />`                            | `oninspect`      |
| Select marks                      | `select="point"`                         | `onselect`       |
| Select an area                    | `select="interval"`                      | `onselect`       |
| Zoom into an area                 | `zoom`                                   | `onzoom`         |
| Highlight a group from the legend | `<GuideLegend channel="color" focus />`  | `onlegendfocus`  |
| Hide a group from the legend      | `<GuideLegend channel="color" filter />` | `onlegendfilter` |

React and Svelte use the same names. The [interaction reference](/guide/interaction-reference) lists
every option, event, and diagnostic.

## Inspection

`<Inspect />` adds a tooltip, a crosshair, and keyboard steps from mark to mark. A click or Enter pins
the tooltip.

:::code

```svelte fragment
<GGPlot {data} aes={{ x: "date", y: "value", color: "series" }}>
  <GeomLine />
  <Inspect mode="x" />
</GGPlot>
```

```tsx fragment
<GGPlot data={data} aes={{ x: "date", y: "value", color: "series" }}>
  <GeomLine />
  <Inspect mode="x" />
</GGPlot>
```

:::

| `mode`  | The tooltip shows                                                              |
| ------- | ------------------------------------------------------------------------------ |
| `auto`  | The default. ggts picks a mode from the layer: `x` for lines, `exact` for bars |
| `exact` | The mark under the pointer                                                     |
| `x`     | One value per series at the nearest x                                          |
| `y`     | One value per series at the nearest y                                          |
| `xy`    | The mark nearest to the pointer                                                |

Keep `auto` or `exact` for bars, box plots, violins, and intervals.

- With `inspect={false}` on a layer, the pointer ignores its marks. Use it for labels and backgrounds.
- `maxDistance` is the largest distance from the pointer to a mark, in CSS pixels.
- `muteSiblings` fades the other marks.
- `tooltipTotal="bottom"` adds the total of a stack.
- `crosshair` sets the guide lines, and `tooltip={false}` leaves only the crosshair.

To draw your own tooltip, pass `content`:

:::code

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

```tsx fragment
<GGPlot data={data} aes={{ x: "date", y: "value" }}>
  <GeomPoint />
  <Inspect content={(inspection) => <strong>{String(inspection.focus.row?.name)}</strong>} />
</GGPlot>
```

:::

If the tooltip holds buttons or links, set `contentMode="interactive"`. The reader can then move the
focus into a pinned tooltip.

## Identity

ggts finds a selected row again by its datum key. The key is the `id` column of your data. Without an
`id` column, the key is the row index, which changes when you sort or filter the data. `identity` names
another column:

```svelte fragment
<Inspect identity="year" />
```

`select={{ type: "point", identity: "year" }}` and `createPlotInteraction({ identity: "year" })` take
the same option. Each key must be unique. ggts reports a missing or repeated key to `ondiagnostic`.

## Point and interval selection

A point selection returns the keys of the selected rows. An interval selection returns the ranges in
data values and the keys of the rows inside.

:::code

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

:::

`select={{ type: "point", multiple: true }}` lets a reader select more than one point. In a chart with
facets, `select={{ type: "interval", preset: "union" }}` sets the panels that an interval covers:

| `preset`      | Effect                                                              |
| ------------- | ------------------------------------------------------------------- |
| `independent` | The default. A new interval replaces the interval of the same panel |
| `union`       | Each panel has its interval, and the event joins the keys           |
| `cross-panel` | One interval applies to each panel                                  |

See [interval selection](/examples/interactions/interval-selection) and
[intervals in facets](/examples/interaction/facet-intervals).

## Brush zoom

`zoom` lets a reader drag over an area to zoom. `zoom={{ mode: "x" }}` keeps the y axis. A double click
or `resetScales()` on the component instance restores the axes. The event holds the new domains in data
values, because the semantic viewport of the chart maps pixels to data values.

```svelte fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy" }} zoom={{ mode: "x" }}>
  <GeomPoint />
</GGPlot>
```

If a chart has both an interval selection and a zoom, one drag cannot do both. Set `tool` to
`"select-area"` or `"zoom-area"` from your own buttons. A chart with facets does not support zoom.

## Legend focus

`focus` on `GuideLegend` turns each legend entry into a button. A hover previews the group, and a click
keeps it. The other groups fade, but the data, the scales, and the colors stay the same. Escape clears
the focus. `GuideColorsteps` has the same prop. See the [example](/examples/interaction/legend-focus).

```svelte fragment
<GuideLegend channel="color" focus />
```

## Legend filtering

`filter` adds a checkbox for each group. A hidden group leaves the data before ggts computes the facets,
the stats, and the scales, so a trend line changes. Each group keeps its color. See the
[example](/examples/interaction/legend-filter).

```svelte fragment
<GuideLegend channel="color" filter={{ multiple: false }} />
```

With `multiple: false`, a click shows one group and hides the others.

## Shared controlled state

`createPlotInteraction` holds the selection, the highlight, and the zoom outside a chart. Charts that
share a controller and a scope show the same selection:

:::code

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

:::

The scope names what the keys mean. Give two charts the same `keys` name if their keys name the same
rows. To share a zoom, add a name for each axis: `{ keys: "penguin", x: "flipper-mm" }`.

A highlight, a selection, or a legend focus changes how the marks look (the semantic projection), not
the scales or the stats. Only the chart that the reader used sends an event. After you replace the data,
call `reconcileKeys(keys, { scope })` to drop the keys that no longer exist. See
[linked views](/examples/interaction/linked-views).

## Events

`oninteraction` receives every event. Each event has a `type`, a
`phase`, and a `source`: `pointer`, `keyboard`, `touch`, or `programmatic`.

| Callback         | Phases                            | Main fields                                    |
| ---------------- | --------------------------------- | ---------------------------------------------- |
| `oninspect`      | `change`, `clear`                 | `focus`, `members`, `axisLabels`, `state`      |
| `onselect`       | `start`, `change`, `end`, `clear` | `keys`, and for an interval `domain`, `pixels` |
| `onzoom`         | `end`, `clear`                    | `domains`                                      |
| `onlegendfocus`  | `change`, `clear`                 | `value`, `label`, `keys`, `state`              |
| `onlegendfilter` | `change`, `remove`, `clear`       | `clause`                                       |

`focus` and `members` hold the source `row`, its `key`, and the mapped `fields`. A bar that counts rows
has no single row: `row` is `null`, and `sourceKeys` and `lineageCount` describe the rows behind it.

## Keyboard and screen readers

| Key                 | Action                                                       |
| ------------------- | ------------------------------------------------------------ |
| Arrow keys          | Move from mark to mark                                       |
| Enter or Space      | Pin the tooltip, select the mark, or set a corner of an area |
| Delete or Backspace | Clear the selection                                          |
| Escape              | Close the tooltip, or cancel an area                         |

A screen reader announces each mark that the keyboard reaches. `ariaLabel` names the chart. Without it,
the title is the name.
