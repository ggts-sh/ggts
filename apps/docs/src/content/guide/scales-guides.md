# Scales and guides

A scale maps data values to a position, a color, or another style. A guide draws the scale as an axis or
a legend. ggts picks a scale for each mapped field: linear for numbers, time for dates, and one band per
value for categories.

:::code

```svelte fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy", color: "vehicleClass" }}>
  <GeomPoint />
  <ScaleXContinuous domain={[1, 6]} labels=".1f" />
  <ScaleColorDiscrete scheme="colorblind" />
</GGPlot>
```

```tsx fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy", color: "vehicleClass" }}>
  <GeomPoint />
  <ScaleXContinuous domain={[1, 6]} labels=".1f" />
  <ScaleColorDiscrete scheme="colorblind" />
</GGPlot>
```

```ts fragment
gg(cars, aes({ x: "weight", y: "economy", color: "vehicleClass" }))
  .geomPoint()
  .scaleXContinuous({ domain: [1, 6], labels: ".1f" })
  .scaleColorDiscrete({ scheme: "colorblind" });
```

:::

The components have the same names and props in React and Svelte, and the builder has a method for each
scale. The [scales reference](/reference/scales) lists every scale and its options.

## Limits

`domain` sets the limits. By default, a value outside the limits becomes missing before ggts computes
stats, so it does not count in a fit, a bin, or a summary. `oob="squish"` moves the value to the nearest
limit.

```svelte fragment
<ScaleYContinuous domain={[0, 100]} oob="squish" />
```

To zoom without removing rows, set the limits on the
[coordinates](/guide/facets-coordinates#scale-transforms-and-coordinate-transforms).

A numeric axis is 5% longer than the data at each end. `expand={{ mult: 0, add: 0 }}` removes the
padding.

## Log and square root axes

```svelte fragment
<ScaleXLog10 />
<ScaleYSqrt />
```

The scale transforms the values before the stats. A linear fit on a log axis is a fit to the logarithms.
A log axis needs values above 0. ggts drops the other values and gives the warning
[`scale-transform-domain`](/guide/errors#scale-transform-domain).

## Breaks and labels

`breaks` places the ticks, and `labels` formats them with a [d3-format](https://d3js.org/d3-format)
string:

```svelte fragment
<ScaleYContinuous breaks={[0, 0.25, 0.5]} labels=".0%" />
```

An array names each break:

```ts fragment
gg(rows, aes({ x: "x", y: "y" }))
  .geomPoint()
  .scaleXContinuous({ breaks: [4, 14], labels: ["Group A", "Group B"] });
```

The array needs one label for each break. `minorBreaks` places grid lines between the ticks. `reverse`
flips the axis. `locale: "de-DE"` writes 15000 as `15.000` with the format `",d"`.

`<Labs>` sets the titles of the axes and legends. See [axes and ticks](/reference/axes) and
[labels](/reference/labs).

## Date and time axes

`<ScaleXDate />` and `<ScaleXDatetime />` give a field with dates a time axis. [Dates](/guide/temporal-scales)
covers formats, intervals, and time zones, and how to load the date code.

## Binned positions

`ScaleXBinned` puts numbers into bins and draws each mark at the center of its bin. Tooltips and events
keep the original value.

```svelte fragment
<ScaleXBinned transform="log10" breaks={[1, 10, 100, 1000]} />
```

## Categorical axis labels

If the labels of a categorical axis do not fit, ggts wraps or rotates them. For labels that need more space, it
hides some labels or shortens them, and gives a warning. To set the layout, pass `guide`:

```svelte fragment
<ScaleXDiscrete guide={{ mode: "rotate", angle: -45 }} />
```

`mode` is `auto`, `single`, `wrap`, `rotate`, or `off`. For many long names, put the categories on the y
axis: see [horizontal bars](/examples/bar/horizontal).

## Categorical color

The default palette has 10 colors. ggts gives them to the categories in the order of the rows. While a
chart is on the page, each category keeps its color when you filter or sort the rows. For the same colors
in each render, set the order with `domain`. `scheme` names another [palette](/palettes):

```svelte fragment
<ScaleColorDiscrete scheme="Dark2" />
```

If the data has more categories than the palette has colors, the colors repeat, and ggts gives the
warning [`palette-exhausted`](/guide/errors#palette-exhausted-warning). `onExhaust="error"` stops the
render instead.

## Continuous, binned, manual, and identity color

A numeric field gets the `viridis` ramp and a color bar.

| To draw                         | Use                                                                  |
| ------------------------------- | -------------------------------------------------------------------- |
| Another named ramp              | `<ScaleColorContinuous scheme="cividis" />`                          |
| Two or three colors of your own | `<ScaleColorGradient />`, `<ScaleColorGradient2 />`                  |
| A color step per interval       | `<ScaleColorBinned breaks={[0, 12, 35]} />`                          |
| A set color per category        | `<ScaleColorManual domain={["a", "b"]} values={["#47a", "#e67"]} />` |
| The colors in your data         | `<ScaleColorIdentity />`                                             |

`ScaleColorGradient2` puts its middle color at the center of the domain. To put it at 0, set a domain with
0 at its center. Each color scale has a `ScaleFill` form.

```svelte fragment
<ScaleFillGradient2 low="#b2182b" mid="#f7f7f7" high="#2166ac" domain={[-10, 10]} />
```

An interval of a binned scale includes its lower bound. The last interval includes both bounds.
`naValue` is the color for a missing value. `unknownValue` is the color for a value that the scale does
not know.

## Size, shape, and line styles

```svelte fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy", size: "horsepower", shape: "drive" }}>
  <GeomPoint />
  <ScaleSizeContinuous range={[2, 10]} />
</GGPlot>
```

The area of a symbol, not its width, follows the value of `size`. `shape` has 7 symbols and `linetype`
has a fixed set of dashes, so a field with more values is an error. A number needs a binned scale for
both, such as `<ScaleShapeBinned />`.

### Layers for each style

A layer rejects a style that it cannot draw, with the error
[`unsupported-geom-aesthetic`](/guide/errors#unsupported-geom-aesthetic).

| Style       | Layers                                                                                                                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `alpha`     | All layers                                                                                                                                                                                          |
| `size`      | `GeomPoint`, `GeomJitter`, `GeomCount`, `GeomDotplot`, `GeomPointrange`, `GeomQq`, `GeomText`, `GeomLabel`, `GeomSf`, `GeomSfText`, `GeomSfLabel`                                                   |
| `shape`     | `GeomPoint`, `GeomJitter`, `GeomCount`, `GeomDotplot`, `GeomPointrange`, `GeomQq`, `GeomSf`                                                                                                         |
| `linewidth` | All except `GeomPoint`, `GeomJitter`, `GeomCount`, `GeomDotplot`, `GeomQq`, `GeomText`, `GeomSfText`, `GeomSfLabel`, `GeomCol`, `GeomBar`, `GeomHistogram`, `GeomArea`, `GeomDensity`, `GeomRaster` |
| `linetype`  | The layers of `linewidth` except `GeomHex`, `GeomBin2d`, `GeomLabel`                                                                                                                                |

The page of each layer in the [reference](/reference/geoms) lists its styles.

### Set a style for all marks

`aes={{ color: "species" }}` maps a field. To set one value for all marks, use a prop of the
layer, or `value` for a color. A set value adds no legend:

```svelte fragment
<GeomPoint size={4} aes={{ color: { value: "#4477aa" } }} />
```

## Responsive guide presentation

ggts puts the legend on the right. At a chart width of 480 px or less, or if the legend leaves less than
320 px for the panel, it moves the legend below the panel.

```svelte fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy", color: "vehicleClass" }}>
  <GeomPoint />
  <GuideLegend channel="color" position="bottom" title="Class" />
  <GuideAxis channel="x" showTicks={false} />
  <Legend order="sorted" />
</GGPlot>
```

The builder takes the same options in `.guides()`:

```ts fragment
import { aes, gg, guideAxis, guideLegend } from "@ggts-sh/spec";

gg(cars, aes({ x: "weight", y: "economy", color: "vehicleClass" }))
  .geomPoint()
  .guides({
    x: guideAxis({ showTicks: false }),
    color: guideLegend({ position: "bottom", title: "Class" }),
  });
```

| Grammar layer         | Sets                                                                         |
| --------------------- | ---------------------------------------------------------------------------- |
| `<GuideLegend />`     | The position, direction, title, and key size of one legend                   |
| `<GuideColorbar />`   | The position, direction, title, ticks, and labels of a color bar             |
| `<GuideColorsteps />` | The position, direction, title, and labels of a binned color                 |
| `<GuideAxis />`       | The title, ticks, and labels of one axis                                     |
| `<GuideNone />`       | No axis or legend for one channel                                            |
| `<Legend />`          | The order of the entries: `stable-domain`, `present-first-seen`, or `sorted` |

Two categorical channels that map the same field share one legend. The order of the entries
does not change the colors. The [guides reference](/reference/guides) lists every option.
