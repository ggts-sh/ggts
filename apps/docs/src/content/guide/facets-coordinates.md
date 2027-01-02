# Facets and coordinates

A facet splits rows into panels, one per value of a field. Coordinates control how the two axes form
each panel: flipped, equal-unit, transformed, or polar.

## Facet a comparison

:::code

```tsx fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy" }}>
  <GeomPoint />
  <FacetWrap field="vehicleClass" ncol={2} />
</GGPlot>
```

```svelte fragment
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

`FacetWrap` lays out panels in rows of `ncol`. `FacetGrid` crosses two fields.

```tsx fragment
<FacetGrid rows="year" cols="region" />
```

ggts computes stats per panel, so `GeomSmooth` fits one line in each panel. A layer missing the facet
field draws in every panel.

### Panel scales

Panels share both positional scales by default for cross-panel comparison. `scales="free_y"` gives each
panel its own y scale; `free_x` and `free` work the same way. Color scales stay shared across panels.
See [free y scales](/examples/facet/wrap-free-y).

### Panel titles

`strip={{ position: "left" }}` moves panel titles, and `strip={{ show: false }}` hides them. Pass the
object form of a field to set panel order and labels.

```tsx fragment
<FacetWrap field={{ field: "drive", levels: ["f", "r"], labels: { f: "Front", r: "Rear" } }} />
```

See [ordered panels with side titles](/examples/facet/ordered-side-strips).

## Size grid panels by scale length

In `FacetGrid`, `space` sizes each panel in proportion to its scale length: a column with six
categories takes twice the width of one with three. Pair `space` with matching free `scales`.

```tsx fragment
<GGPlot data={mpg} aes={{ x: "class", y: "hwy" }}>
  <GeomPoint />
  <FacetGrid cols="drv" scales="free_x" space="free_x" />
</GGPlot>
```

`free_x` scales widths, `free_y` scales heights, and `free` scales both. `FacetWrap` does not support
`space`. See [grid with free space](/examples/facet/grid-space).

## Horizontal bars

`CoordFlip` swaps x onto the vertical axis without changing mappings, stats, or stacking.

```tsx fragment
<GGPlot data={sales} aes={{ x: "region", y: "total" }}>
  <GeomCol />
  <CoordFlip />
</GGPlot>
```

## Scale transforms and coordinate transforms

A scale transform changes values before stats run. A coordinate transform changes drawing after stats
run.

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

Scale limits remove rows before stats run. Coordinate limits keep every row and zoom without changing
a fit.

:::code

```tsx fragment
import { Coord } from "@ggts-sh/react";
import { coordTransform } from "@ggts-sh/spec";

export const zoom = <Coord value={coordTransform({ x: { limits: [0, 50] } })} />;
```

```svelte fragment
<CoordTransform x={{ limits: [0, 50] }} />
```

```ts fragment
gg(rows, aes({ x: "exposure", y: "response" }))
  .geomSmooth()
  .coordTransform({ x: { limits: [0, 50] } });
```

:::

`clip: false` lets marks draw outside the panel. `log10` and `sqrt` coordinate transforms require a
numeric axis.

## Fixed aspect

`CoordFixed` fixes the physical ratio between y units and x units. `ratio` divides the length of a y
unit by the length of an x unit.

```tsx fragment
<CoordFixed ratio={1} />
```

ggts centers the largest panel matching `ratio` inside the space left by titles, axes, and legends.
When either fitted dimension falls below 64 px, ggts retains the exact rectangle, drops minor
furniture, marks the layout degraded, and emits the warning
[`coord-fixed-degraded`](/guide/errors#coord-fixed-degraded). Fixed aspect requires fixed facet
scales. See the [fixed ratio example](/examples/point/fixed-aspect).

## Polar coordinates and maps

`CoordRadial` maps one axis to angle and the other to radius, supporting partial arcs, `innerRadius`,
and `reverse`. `CoordPolar` wraps radial coordinates with `clip` enabled by default and `direction`
(`1` or `-1`); use `CoordRadial` for new charts. With `theta="y"`, a stacked bar becomes a ring per x
value, and a single x value becomes a pie.

```tsx fragment
<GGPlot data={sales} aes={{ x: "year", y: "total", fill: "region" }}>
  <GeomCol />
  <CoordRadial theta="y" innerRadius={0.5} expand={false} />
</GGPlot>
```

`CoordSf` applies `CoordFixed` for map layers and does not project longitude and latitude; pass
projected coordinates. The [coordinates reference](/reference/coords) lists every option.
