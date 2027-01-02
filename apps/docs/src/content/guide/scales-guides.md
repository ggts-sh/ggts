# Scales and guides

ggts selects a scale for each mapped field: linear for numbers, time for dates, and one band per value
for categories.

:::code

```tsx fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy", color: "vehicleClass" }}>
  <GeomPoint />
  <ScaleXContinuous domain={[1, 6]} labels=".1f" />
  <ScaleColorDiscrete scheme="colorblind" />
</GGPlot>
```

```svelte fragment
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

The [scales reference](/reference/scales) lists every scale and its options.

## Limits

`domain` sets the limits. By default, out-of-range values become missing before stats run, excluding
them from fits, bins, and summaries. `oob="squish"` clamps out-of-range values to the nearest limit.

```tsx fragment
<ScaleYContinuous domain={[0, 100]} oob="squish" />
```

To zoom without dropping rows, set limits on
[coordinates](/guide/facets-coordinates#scale-transforms-and-coordinate-transforms).

Numeric axes add 5% padding at each end. `expand={{ mult: 0, add: 0 }}` removes it.

## Log and square root axes

```tsx fragment
<>
  <ScaleXLog10 />
  <ScaleYSqrt />
</>
```

The scale transforms values before stats run. A linear fit on a log axis fits the logarithms. Log axes
require values above 0; ggts drops non-positive values and emits the warning
[`scale-transform-domain`](/guide/errors#scale-transform-domain).

## Breaks and labels

`breaks` places ticks, and `labels` formats them with a [d3-format](https://d3js.org/d3-format)
string.

```tsx fragment
<ScaleYContinuous breaks={[0, 0.25, 0.5]} labels=".0%" />
```

An array names each break.

```ts fragment
gg(rows, aes({ x: "x", y: "y" }))
  .geomPoint()
  .scaleXContinuous({ breaks: [4, 14], labels: ["Group A", "Group B"] });
```

The array requires one label per break. `minorBreaks` places grid lines between ticks. `reverse`
flips the axis. `locale: "de-DE"` formats 15000 as `15.000` with `",d"`.

`<Labs>` sets axis and legend titles. See [axes and ticks](/reference/axes) and
[labels](/reference/labs).

## Date and time axes

`<ScaleXDate />` and `<ScaleXDatetime />` give date fields a time axis. [Dates](/guide/temporal-scales)
covers formats, intervals, time zones, and `installTemporal()`.

## Binned positions

`ScaleXBinned` bins numbers and draws each mark at its bin center. Tooltips and events retain the
original value.

```tsx fragment
<ScaleXBinned transform="log10" breaks={[1, 10, 100, 1000]} />
```

## Categorical axis labels

When categorical axis labels collide, ggts wraps or rotates them. ggts hides or shortens labels that
collide after wrapping or rotation, with a warning. Pass `guide` to set the layout.

```tsx fragment
<ScaleXDiscrete guide={{ mode: "rotate", angle: -45 }} />
```

`mode` accepts `auto`, `single`, `wrap`, `rotate`, or `off`. For long category lists, put categories
on the y axis ([horizontal bars](/examples/bar/horizontal)).

## Categorical color

The default palette has 10 colors, assigned in row order. While a chart stays mounted, each category
keeps its color when you filter or sort rows. Set `domain` for identical color order across
renders, and `scheme` to select another [palette](/palettes).

```tsx fragment
<ScaleColorDiscrete scheme="Dark2" />
```

When categories exceed the palette length, colors repeat and ggts emits the warning
[`palette-exhausted`](/guide/errors#palette-exhausted-warning). `onExhaust="error"` throws an error.

## Continuous, binned, manual, and identity color

Numeric fields default to the `viridis` ramp with a color bar.

| To draw                    | Use                                                                  |
| -------------------------- | -------------------------------------------------------------------- |
| Another named ramp         | `<ScaleColorContinuous scheme="cividis" />`                          |
| Two or three custom colors | `<ScaleColorGradient />`, `<ScaleColorGradient2 />`                  |
| A color step per interval  | `<ScaleColorBinned breaks={[0, 12, 35]} />`                          |
| A fixed color per category | `<ScaleColorManual domain={["a", "b"]} values={["#47a", "#e67"]} />` |
| Colors stored in the data  | `<ScaleColorIdentity />`                                             |

`ScaleColorGradient2` centers its middle color on the domain. Set a domain centered on 0 to place the
midpoint at 0. Every color scale has a matching `ScaleFill` component.

```tsx fragment
<ScaleFillGradient2 low="#b2182b" mid="#f7f7f7" high="#2166ac" domain={[-10, 10]} />
```

Binned intervals include their lower bound; the last interval includes both bounds. `naValue` styles
missing values, and `unknownValue` styles unknown values.

## Size, shape, and line styles

```tsx fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy", size: "horsepower", shape: "drive" }}>
  <GeomPoint />
  <ScaleSizeContinuous range={[2, 10]} />
</GGPlot>
```

`size` scales symbol area, not width. `shape` has 7 symbols and `linetype` has a fixed set of dash
patterns, so exceeding either limit throws an error. Numeric fields require a binned scale such as
`<ScaleShapeBinned />`.

### Layers for each style

A layer rejects unsupported styles with
[`unsupported-geom-aesthetic`](/guide/errors#unsupported-geom-aesthetic).

| Style       | Layers                                                                                                                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `alpha`     | All layers                                                                                                                                                                                          |
| `size`      | `GeomPoint`, `GeomJitter`, `GeomCount`, `GeomDotplot`, `GeomPointrange`, `GeomQq`, `GeomText`, `GeomLabel`, `GeomSf`, `GeomSfText`, `GeomSfLabel`                                                   |
| `shape`     | `GeomPoint`, `GeomJitter`, `GeomCount`, `GeomDotplot`, `GeomPointrange`, `GeomQq`, `GeomSf`                                                                                                         |
| `linewidth` | All except `GeomPoint`, `GeomJitter`, `GeomCount`, `GeomDotplot`, `GeomQq`, `GeomText`, `GeomSfText`, `GeomSfLabel`, `GeomCol`, `GeomBar`, `GeomHistogram`, `GeomArea`, `GeomDensity`, `GeomRaster` |
| `linetype`  | The layers of `linewidth` except `GeomHex`, `GeomBin2d`, `GeomLabel`                                                                                                                                |

Each layer page in the [reference](/reference/geoms) lists its supported styles.

### Set a style for all marks

`aes={{ color: "species" }}` maps a field. Set a layer prop, or `value` for color, to apply one
constant across all marks with no legend.

```tsx fragment
<GeomPoint size={4} aes={{ color: { value: "#4477aa" } }} />
```

## Responsive guide presentation

ggts places legends on the right. At container widths of 480 px or less, or when the legend leaves
less than 320 px for the panel, the legend moves below the panel.

```tsx fragment
<GGPlot data={cars} aes={{ x: "weight", y: "economy", color: "vehicleClass" }}>
  <GeomPoint />
  <GuideLegend channel="color" position="bottom" title="Class" />
  <GuideAxis channel="x" showTicks={false} />
  <Legend order="sorted" />
</GGPlot>
```

The builder takes the same options in `.guides()`.

```ts fragment
import { aes, gg, guideAxis, guideLegend } from "@ggts-sh/spec";

gg(cars, aes({ x: "weight", y: "economy", color: "vehicleClass" }))
  .geomPoint()
  .guides({
    x: guideAxis({ showTicks: false }),
    color: guideLegend({ position: "bottom", title: "Class" }),
  });
```

| Grammar layer         | Sets                                                            |
| --------------------- | --------------------------------------------------------------- |
| `<GuideLegend />`     | Position, direction, title, and key size of one legend          |
| `<GuideColorbar />`   | Position, direction, title, ticks, and labels of a color bar    |
| `<GuideColorsteps />` | Position, direction, title, and labels of a binned color ramp   |
| `<GuideAxis />`       | Title, ticks, and labels of one axis                            |
| `<GuideNone />`       | Hides the axis or legend for one channel                        |
| `<Legend />`          | Entry order: `stable-domain`, `present-first-seen`, or `sorted` |

Two categorical channels mapping the same field share one legend. Entry order does not change color
assignments. The [guides reference](/reference/guides) lists every option.
