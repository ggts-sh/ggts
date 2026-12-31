# Statistics and positions

Each mark layer has a stat and a position. The stat computes the rows that the layer draws. The position
moves marks that share a place, such as bars at one x value.

:::code

```svelte fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy" }}>
  <GeomPoint />
  <GeomSmooth method="lm" />
</GGPlot>
```

```tsx fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy" }}>
  <GeomPoint />
  <GeomSmooth method="lm" />
</GGPlot>
```

```ts fragment
gg(cars, aes({ x: "weight", y: "economy" })).geomPoint().geomSmooth({ method: "lm" });
```

:::

`GeomPoint` has the stat `identity`: it draws one mark for each row. `GeomSmooth` has the stat `smooth`:
it fits a line, then draws the fit and its 95% confidence band.

## Choose a layer

| To show                          | Layer                                                      | Example                                          |
| -------------------------------- | ---------------------------------------------------------- | ------------------------------------------------ |
| A trend                          | `<GeomSmooth />`                                           | [Loess fit](/examples/smooth/loess-scatter)      |
| Rows per category                | `<GeomBar />`                                              | [Stacked bars](/examples/bar/stacked)            |
| A distribution                   | `<GeomHistogram />`, `<GeomDensity />`, `<GeomFreqpoly />` | [Histogram](/examples/histogram/basic)           |
| Each value of a distribution     | `<GeomDotplot />`                                          | [Dot plot](/examples/dotplot/histodot)           |
| Distributions side by side       | `<GeomBoxplot />`, `<GeomViolin />`                        | [Box plot](/examples/boxplot/by-category)        |
| A mean and its error             | `<GeomPointrange stat="summary" />`                        | [Mean and error](/examples/errorbar/mean-se)     |
| Quantiles of y along x           | `<GeomQuantile />`                                         | [Quantile lines](/examples/point/quantile-lines) |
| Where points are dense           | `<GeomDensity2d />`, `<GeomBin2d />`, `<GeomHex />`        | [Density contours](/examples/density/kde-2d)     |
| A surface on a grid              | `<GeomContour />`, `<GeomRaster />`                        | [Contours](/examples/contour/basic)              |
| The spread of a group            | `<GeomPath stat="ellipse" />`                              | [Ellipses](/examples/path/ellipse-rings)         |
| Sample and theoretical quantiles | `<GeomQq />`, `<GeomQqLine />`                             | [Normal Q–Q plot](/examples/qq/normal)           |
| Regions of a map                 | `<GeomSf />`, `<GeomMap />`                                | [Choropleth](/examples/map/choropleth)           |

The [stat reference](/reference/stats) lists each stat, its options, and its layers.

A component registers its default stat. For another stat, such as `summary` or `ellipse`, call
`registerAll()` from `@ggts-sh/react` or `@ggts-sh/svelte` once before the first render.

## Groups

ggts splits the rows into groups before it computes a stat. A group is one combination of the
discrete fields that you map, such as `color` or `fill`. With `color: "species"`, `GeomSmooth` fits one
line for each species.

A discrete x makes groups. To draw one line across the categories, map `group`:

```svelte fragment
<GGPlot
  data={rows}
  aes={{ x: "month", y: "sales", color: "region", group: "region" }}
>
  <GeomLine />
</GGPlot>
```

## Map a computed column

A stat adds columns that you can map with `{ stat: "name" }`. A histogram computes `count` and
`density`, and draws `count` by default. This histogram draws `density`, so a density curve fits over
it:

```svelte fragment
<GGPlot data={cars} aes={{ x: "economy" }}>
  <GeomHistogram aes={{ y: { stat: "density" } }} />
  <GeomDensity alpha={0.3} />
</GGPlot>
```

## Bins

`GeomHistogram`, `GeomFreqpoly`, `GeomDotplot`, and the stat `summary_bin` share these options:

| Option     | Meaning                                                 |
| ---------- | ------------------------------------------------------- |
| `bins`     | The number of bins                                      |
| `binwidth` | The width of a bin in data units, in place of `bins`    |
| `boundary` | A value where one bin ends and the next starts          |
| `center`   | A value at the center of a bin, in place of `boundary`  |
| `closed`   | The edge that belongs to the bin: `"right"` or `"left"` |

```svelte fragment
<GeomHistogram binwidth={0.5} boundary={0} />
```

## Summaries

The stat `summary` reduces each group at a discrete x to a mean and its standard error. It works on
`GeomErrorbar`, `GeomLinerange`, `GeomPointrange`, and `GeomCrossbar`. `fun`, `funMin`, and `funMax`
set other functions, such as `"median"`.

For a continuous x, `summary_bin` computes one summary per bin:

:::code

```svelte fragment
<GeomPoint alpha={0.35} />
<GeomErrorbar stat="summary_bin" binwidth={1} boundary={0} width={0.4} />
<GeomLine stat="summary_bin" binwidth={1} boundary={0} />
```

```ts fragment
gg(data, aes({ x: "x", y: "y" }))
  .geomPoint({ alpha: 0.35 })
  .geomErrorbar({ stat: "summary_bin", binwidth: 1, boundary: 0 })
  .geomLine({ stat: "summary_bin", binwidth: 1, boundary: 0 });
```

:::

`summary_rolling` computes a summary in a moving window. `window` is its width in x units. See
[mean and error per bin](/examples/errorbar/summary-bin).

## Fits

`GeomSmooth` uses loess if the largest group has fewer than 1,000 rows, and a linear fit for 1,000 or more.
`method="loess"` or `method="lm"` sets the choice. `span` is the share of the rows that each loess point
uses, and `se={false}` removes the band.

`GeomQuantile` fits a line to each quantile of y. The default quantiles are 0.25, 0.5, and 0.75:

```svelte fragment
<GeomPoint />
<GeomQuantile quantiles={[0.1, 0.5, 0.9]} />
```

`<GeomPath stat="ellipse" level={0.95} />` draws the ellipse that holds 95% of a bivariate normal
distribution with the mean and covariance of the group.

## Contours and 2D density

`GeomContour` draws lines of equal `z`. The rows must form a regular grid of x and y. `GeomDensity2d`
needs only x and y: it estimates their density, then draws the contours.

```svelte fragment
<GeomPoint alpha={0.5} />
<GeomDensity2d bins={5} />
```

`breaks`, `binwidth`, or `bins` sets the levels. `GeomDensity2dFilled` fills the rings, and drops a
ring that the edge of the grid cuts. See [filled density](/examples/density/kde-2d-filled).

## Maps

`GeomSf` draws GeoJSON geometries. Each row holds one geometry as a JSON string in the column
`geometry`. The coordinates must be projected before you pass them.

```svelte fragment
<GGPlot data={regions} aes={{ fill: "rate", label: "region" }}>
  <GeomSf />
  <GeomSfText />
</GGPlot>
```

`GeomSfText` puts a label on each part of a geometry: at the centroid of a polygon, or at the mean of the
vertices of a line. `GeomSfLabel` adds a box behind the text. One
layer holds points, lines, or polygons, not a mix. See [region labels](/examples/sf/labels).

`GeomMap` joins your values to a table of map outlines, with the columns `long`, `lat`, and `region`:

```svelte fragment
<GGPlot data={rates} aes={{ map_id: "region", fill: "rate" }}>
  <GeomMap map={{ values: fortified }} />
</GGPlot>
```

A region without an outline gives the warning `map-region-missing`.

## Change the rows without a summary

| Stat      | Effect                                                                            | Layers                         |
| --------- | --------------------------------------------------------------------------------- | ------------------------------ |
| `unique`  | Draws one mark for rows with the same x, y, and group                             | Most layers                    |
| `connect` | Joins points with corners: `hv`, `vh`, or `mid`                                   | Line, path                     |
| `align`   | Interpolates each group at the x values of all groups                             | Line, area                     |
| `manual`  | Keeps the first or last row, or computes a mean, median, minimum, maximum, or sum | Point, line, path, text, label |
| `ecdf`    | Computes the share of rows at or below each x. Map x and not y                    | Line                           |

```svelte fragment
<GeomPath stat="connect" connection="hv" />
<GeomPoint stat="manual" fun="mean" />
```

## Positions

| Position   | Effect                                                | Default for                                       |
| ---------- | ----------------------------------------------------- | ------------------------------------------------- |
| `identity` | Leaves the marks in place                             | Most layers                                       |
| `stack`    | Puts the groups on top of each other                  | `GeomBar`, `GeomCol`, `GeomHistogram`, `GeomArea` |
| `fill`     | Stacks the groups, then scales each stack to 1        |                                                   |
| `dodge`    | Puts the groups side by side                          | `GeomBoxplot`, `GeomViolin`                       |
| `jitter`   | Moves each point by a random amount with a fixed seed | `GeomJitter`                                      |
| `nudge`    | Moves each mark by a fixed amount                     |                                                   |
| `repel`    | Moves text labels apart until they do not overlap     |                                                   |

```svelte fragment
<GeomBar position="dodge" />
<GeomJitter width={0.2} height={0} seed={1} />
<GeomText position="repel" positionParams={{ leader: true }} />
```

The seed makes a jittered chart the same on each render, on the server and in the browser. The
[position reference](/reference/positions) lists the options and the layers of each position.

### Stacked areas with missing x values

A stack adds the groups at each x. If a group has no row at an x value inside its range, `GeomArea`
interpolates the group first and gives the advisory `stack-align-applied`. A group is 0 outside its own x
range. To
control each value, add the missing rows to your data.

## Reference lines and annotations

```svelte fragment
<GeomHline yintercept={0} linetype="dashed" />
<GeomVline xintercept={10} />
```

| Layer                              | Draws                                                          |
| ---------------------------------- | -------------------------------------------------------------- |
| `<GeomHline />`, `<GeomVline />`   | A line across the panel at `yintercept` or `xintercept`        |
| `<GeomAbline />`                   | A line with `slope` and `intercept`                            |
| `<GeomSegment />`, `<GeomCurve />` | A straight or curved line from `x`, `y` to `xend`, `yend`      |
| `<GeomSpoke />`                    | A line from `x`, `y` with an `angle` in radians and a `radius` |
| `<GeomRug />`                      | A tick on the edge of the panel for each row                   |
| `<GeomBlank />`                    | Nothing. Its values extend the scales                          |

A layer with its own constant position, such as `<GeomHline yintercept={0} />`, does not use the
mapping of the plot.
