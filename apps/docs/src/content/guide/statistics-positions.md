# Statistics and positions

Each mark layer has a stat and a position. The stat computes the rows that the layer draws. The position
moves marks that share a coordinate, such as bars at one x value.

:::code

```tsx fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy" }}>
  <GeomPoint />
  <GeomSmooth method="lm" />
</GGPlot>
```

```svelte fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy" }}>
  <GeomPoint />
  <GeomSmooth method="lm" />
</GGPlot>
```

```ts fragment
gg(cars, aes({ x: "weight", y: "economy" })).geomPoint().geomSmooth({ method: "lm" });
```

:::

`GeomPoint` uses the `identity` stat and draws one mark per row. `GeomSmooth` uses the `smooth` stat,
fits a line, and draws the fit with its 95% confidence band.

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

The [stat reference](/reference/stats) lists each stat, its options, and its compatible layers.

Each component registers its default stat. For another stat such as `summary` or `ellipse`, call
`registerAll()` from `@ggts-sh/react` or `@ggts-sh/svelte` before the first render.

## Groups

ggts splits rows into groups before computing a stat. A group is one combination of mapped discrete
fields, such as `color` or `fill`. With `color: "species"`, `GeomSmooth` fits one line per species.

A discrete x creates groups. Map `group` to draw one line across categories.

```tsx fragment
<GGPlot data={rows} aes={{ x: "month", y: "sales", color: "region", group: "region" }}>
  <GeomLine />
</GGPlot>
```

## Map a computed column

Stats add computed columns for `{ stat: "name" }`. `GeomHistogram` computes `count` and `density`,
and maps `count` by default. Mapping `density` puts the bars and `GeomDensity` on the same scale.

```tsx fragment
<GGPlot data={cars} aes={{ x: "economy" }}>
  <GeomHistogram aes={{ y: { stat: "density" } }} />
  <GeomDensity alpha={0.3} />
</GGPlot>
```

## Bins

`GeomHistogram`, `GeomFreqpoly`, `GeomDotplot`, and `summary_bin` share these options.

| Option     | Meaning                                             |
| ---------- | --------------------------------------------------- |
| `bins`     | Number of bins                                      |
| `binwidth` | Bin width in data units, replacing `bins`           |
| `boundary` | Value where one bin ends and the next starts        |
| `center`   | Value at the center of a bin, replacing `boundary`  |
| `closed`   | Edge that belongs to the bin: `"right"` or `"left"` |

```tsx fragment
<GeomHistogram binwidth={0.5} boundary={0} />
```

## Summaries

`summary` reduces each group at a discrete x to a mean and standard error. It works on `GeomErrorbar`,
`GeomLinerange`, `GeomPointrange`, and `GeomCrossbar`. `fun`, `funMin`, and `funMax` pick other
functions, such as `"median"`.

For a continuous x, `summary_bin` computes one summary per bin.

:::code

```tsx fragment
<GGPlot data={data} aes={{ x: "x", y: "y" }}>
  <GeomPoint alpha={0.35} />
  <GeomErrorbar stat="summary_bin" binwidth={1} boundary={0} width={0.4} />
  <GeomLine stat="summary_bin" binwidth={1} boundary={0} />
</GGPlot>
```

```svelte fragment
<GGPlot {data} aes={{ x: "x", y: "y" }}>
  <GeomPoint alpha={0.35} />
  <GeomErrorbar stat="summary_bin" binwidth={1} boundary={0} width={0.4} />
  <GeomLine stat="summary_bin" binwidth={1} boundary={0} />
</GGPlot>
```

```ts fragment
gg(data, aes({ x: "x", y: "y" }))
  .geomPoint({ alpha: 0.35 })
  .geomErrorbar({ stat: "summary_bin", binwidth: 1, boundary: 0 })
  .geomLine({ stat: "summary_bin", binwidth: 1, boundary: 0 });
```

:::

`summary_rolling` computes a summary in a moving window of width `window` in x units. See
[mean and error per bin](/examples/errorbar/summary-bin).

## Fits

`GeomSmooth` uses loess when the largest group has fewer than 1,000 rows, and a linear fit at 1,000 or
more. Set `method="loess"` or `method="lm"` to override. `span` controls the share of rows per loess
point, and `se={false}` omits the band.

`GeomQuantile` fits a line to each quantile of y (default quantiles: 0.25, 0.5, 0.75).

```tsx fragment
<GGPlot data={data} aes={{ x: "x", y: "y" }}>
  <GeomPoint />
  <GeomQuantile quantiles={[0.1, 0.5, 0.9]} />
</GGPlot>
```

`<GeomPath stat="ellipse" level={0.95} />` draws the 95% bivariate normal ellipse for each group's
mean and covariance.

## Contours and 2D density

`GeomContour` draws lines of equal `z` on a regular x/y grid. `GeomDensity2d` estimates 2D density
from x and y, then draws the contours.

```tsx fragment
<GGPlot data={data} aes={{ x: "x", y: "y" }}>
  <GeomPoint alpha={0.5} />
  <GeomDensity2d bins={5} />
</GGPlot>
```

`breaks`, `binwidth`, or `bins` sets the levels. `GeomDensity2dFilled` fills the rings and drops
rings clipped by the grid edge. See [filled density](/examples/density/kde-2d-filled).

## Maps

`GeomSf` draws GeoJSON geometries stored as JSON strings in the `geometry` column. Pass projected
coordinates.

```tsx fragment
<GGPlot data={regions} aes={{ fill: "rate", label: "region" }}>
  <GeomSf />
  <GeomSfText />
</GGPlot>
```

`GeomSfText` places one label per geometry part at polygon centroids or line vertex means.
`GeomSfLabel` adds a box behind each label. One layer accepts points, lines, or polygons, not a mix.
See [region labels](/examples/sf/labels).

`GeomMap` joins values to map outlines with columns `long`, `lat`, and `region`.

```tsx fragment
<GGPlot data={rates} aes={{ map_id: "region", fill: "rate" }}>
  <GeomMap map={{ values: fortified }} />
</GGPlot>
```

A missing outline emits the warning `map-region-missing`.

## Transform rows without summarizing {#change-the-rows-without-a-summary}

| Stat      | Effect                                                                            | Layers                         |
| --------- | --------------------------------------------------------------------------------- | ------------------------------ |
| `unique`  | Draws one mark per unique x, y, and group                                         | Most layers                    |
| `connect` | Joins points with corners: `hv`, `vh`, or `mid`                                   | Line, path                     |
| `align`   | Interpolates each group at the x values of all groups                             | Line, area                     |
| `manual`  | Keeps the first or last row, or computes a mean, median, minimum, maximum, or sum | Point, line, path, text, label |
| `ecdf`    | Computes the share of rows at or below each x; map x and omit y                   | Line                           |

```tsx fragment
<GGPlot data={data} aes={{ x: "x", y: "y" }}>
  <GeomPath stat="connect" connection="hv" />
  <GeomPoint stat="manual" fun="mean" />
</GGPlot>
```

## Positions

| Position   | Effect                                                  | Default for                                       |
| ---------- | ------------------------------------------------------- | ------------------------------------------------- |
| `identity` | Leaves marks in place                                   | Most layers                                       |
| `stack`    | Stacks groups on top of each other                      | `GeomBar`, `GeomCol`, `GeomHistogram`, `GeomArea` |
| `fill`     | Stacks groups, then scales each stack to 1              | —                                                 |
| `dodge`    | Places groups side by side                              | `GeomBoxplot`, `GeomViolin`                       |
| `jitter`   | Offsets each point by a random amount with a fixed seed | `GeomJitter`                                      |
| `nudge`    | Offsets each mark by a fixed amount                     | —                                                 |
| `repel`    | Moves text labels apart until they stop overlapping     | —                                                 |

```tsx fragment
<GGPlot data={data} aes={{ x: "category", y: "value", fill: "group" }}>
  <GeomBar position="dodge" />
  <GeomJitter width={0.2} height={0} seed={1} />
  <GeomText position="repel" positionParams={{ leader: true }} />
</GGPlot>
```

A fixed `seed` keeps jitter identical on every server and browser render. The
[position reference](/reference/positions) lists the options and layers of each position.

### Stacked areas with missing x values

A stack sums groups at each x. When a group omits an x value inside its range, `GeomArea`
interpolates it and emits the hint `stack-align-applied` in `model.advisories`. Outside its own x
range, a group contributes 0. Add the missing rows to control each value.

## Reference lines and annotations

```tsx fragment
<GGPlot data={data} aes={{ x: "x", y: "y" }}>
  <GeomHline yintercept={0} linetype="dashed" />
  <GeomVline xintercept={10} />
</GGPlot>
```

| Layer                              | Draws                                                     |
| ---------------------------------- | --------------------------------------------------------- |
| `<GeomHline />`, `<GeomVline />`   | A line across the panel at `yintercept` or `xintercept`   |
| `<GeomAbline />`                   | A line with `slope` and `intercept`                       |
| `<GeomSegment />`, `<GeomCurve />` | A straight or curved line from `x`, `y` to `xend`, `yend` |
| `<GeomSpoke />`                    | A line from `x`, `y` with `angle` in radians and `radius` |
| `<GeomRug />`                      | A tick on the panel edge for each row                     |
| `<GeomBlank />`                    | Nothing; its values extend the trained scales             |

A layer with constant position props, such as `<GeomHline yintercept={0} />`, ignores the plot
mapping.
