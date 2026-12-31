# Facets and coordinates

A facet splits the rows into panels, one for each value of a field. Coordinates set how the two axes
form the panel: flipped, with equal units, or round.

## Facet a comparison

:::code

```svelte fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy" }}>
  <GeomPoint />
  <FacetWrap field="vehicleClass" ncol={2} />
</GGPlot>
```

```tsx fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy" }}>
  <GeomPoint />
  <FacetWrap field="vehicleClass" ncol={2} />
</GGPlot>
```

```ts fragment
gg(cars, aes({ x: "weight", y: "economy" }))
  .geomPoint()
  .facet({ wrap: "vehicleClass", ncol: 2 });
```

:::

`FacetWrap` puts the panels in rows of `ncol`. `FacetGrid` crosses two fields:

```svelte fragment
<FacetGrid rows="year" cols="region" />
```

ggts computes the stats in each panel, so `GeomSmooth` fits one line per panel. A layer whose data does
not have the facet field appears in every panel.

### Panel scales

All panels share both scales, so you can compare positions between panels. `scales="free_y"` gives each
panel its own y scale. The other values are `free_x` and `free`. Colors stay the same in every panel.
See [free y scales](/examples/facet/wrap-free-y).

### Panel titles

`strip={{ position: "left" }}` moves the titles of the panels, and `strip={{ show: false }}` removes
them. To set the order and the text of the panels, use the object form of a field:

```svelte fragment
<FacetWrap field={{ field: "drive", levels: ["f", "r"], labels: { f: "Front", r: "Rear" } }} />
```

See [ordered panels with side titles](/examples/facet/ordered-side-strips).

## Size grid panels by scale length

In a grid, `space` makes the size of a panel follow the length of its scale. A column with six
categories is twice as wide as a column with three. Use it with the matching free `scales`:

```svelte fragment
<GGPlot data={mpg} aes={{ x: "class", y: "hwy" }}>
  <GeomPoint />
  <FacetGrid cols="drv" scales="free_x" space="free_x" />
</GGPlot>
```

`free_x` sets the widths, `free_y` sets the heights, and `free` sets both. `space` does not work with
`FacetWrap`. See the [grid with free space](/examples/facet/grid-space).

## Horizontal bars

`CoordFlip` draws x on the vertical axis. The mapping, the stats, and the stacking do not change.

```svelte fragment
<GGPlot data={sales} aes={{ x: "region", y: "total" }}>
  <GeomCol />
  <CoordFlip />
</GGPlot>
```

## Scale transforms and coordinate transforms

A scale transform changes the values before the stats. A coordinate transform changes the drawing after
the stats:

```ts fragment
// The fit is linear in log10(exposure).
gg(rows, aes({ x: "exposure", y: "response" }))
  .geomSmooth({ method: "lm" })
  .scaleXLog10();

// The fit is linear in exposure, and the axis draws it as a curve.
gg(rows, aes({ x: "exposure", y: "response" }))
  .geomSmooth({ method: "lm" })
  .coordTransform({ x: "log10" });
```

The same rule holds for limits. The limits of a scale remove rows before the stats. The limits of the
coordinates keep every row, so they zoom without a change to a fit:

:::code

```svelte fragment
<CoordTransform x={{ limits: [0, 50] }} />
```

```tsx fragment
import { Coord } from "@ggts-sh/react";
import { coordTransform } from "@ggts-sh/spec";

export const zoom = <Coord value={coordTransform({ x: { limits: [0, 50] } })} />;
```

```ts fragment
gg(rows, aes({ x: "exposure", y: "response" }))
  .geomSmooth()
  .coordTransform({ x: { limits: [0, 50] } });
```

:::

`clip: false` lets marks draw outside the panel. A `log10` or `sqrt` coordinate transform needs a
numeric axis.

## Fixed aspect

`CoordFixed` gives one unit the same length on both axes. `ratio` is the length of a y unit divided by
the length of an x unit.

```svelte fragment
<CoordFixed ratio={1} />
```

ggts centers the largest panel with this ratio in the space that the titles, axes, and legends leave. In
a container that is too small for the ratio, it draws fewer ticks and no minor grid lines, and gives the
warning [`coord-fixed-degraded`](/guide/errors#coord-fixed-degraded). A fixed ratio needs fixed facet
scales. See the [fixed ratio example](/examples/point/fixed-aspect).

## Polar coordinates and maps

`CoordRadial` maps one axis to the angle and the other to the radius. With `theta="y"`, a stacked bar
becomes a ring for each x value, and a chart with one x value is a pie. `innerRadius` leaves a hole in
the center.

```svelte fragment
<GGPlot data={sales} aes={{ x: "year", y: "total", fill: "region" }}>
  <GeomCol />
  <CoordRadial theta="y" innerRadius={0.5} expand={false} />
</GGPlot>
```

`CoordSf` is `CoordFixed` for map layers. It does not project longitude and latitude: pass projected
coordinates. The [coordinates reference](/reference/coords) lists every option.
