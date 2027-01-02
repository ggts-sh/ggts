# Coming from ggplot2

ggts is an independent TypeScript implementation inspired by ggplot2, hrbrthemes, and ggthemes, with
no affiliation to those projects. It adopts familiar names for aesthetics, geoms, stats, positions,
and scales. In React and Svelte, each `+` becomes a child of `<GGPlot>`. In TypeScript, each `+`
becomes a method.

## One chart, four languages

:::code

```tsx complete
import {
  FacetWrap,
  GeomPoint,
  GeomSmooth,
  GGPlot,
  Labs,
  ScaleColorBrewer,
  ThemeMinimal,
} from "@ggts-sh/react";
import { mpg } from "@ggts-sh/core/data";

export default function FuelEconomy() {
  return (
    <GGPlot data={mpg} aes={{ x: "displ", y: "hwy" }}>
      <GeomPoint aes={{ color: "drv" }} alpha={0.6} />
      <GeomSmooth method="loess" aes={{ color: { value: "#333333" } }} />
      <FacetWrap field="year" />
      <ScaleColorBrewer palette="Dark2" domain={["4", "f", "r"]} />
      <ThemeMinimal />
      <Labs
        title="Highway fuel economy by engine size"
        x="Engine size (litres)"
        y="Miles per gallon"
        color="Drive"
      />
    </GGPlot>
  );
}
```

```svelte complete
{{fuelEconomySvelte}}
```

```ts complete
import { registerAll, renderToSVGString } from "@ggts-sh/core";
import { mpg } from "@ggts-sh/core/data";
import { aes, gg } from "@ggts-sh/spec";

registerAll();
const spec = gg(mpg, aes({ x: "displ", y: "hwy" }))
  .geomPoint({ aes: aes({ color: "drv" }), alpha: 0.6 })
  .geomSmooth({ aes: aes({ color: { value: "#333333" } }), method: "loess" })
  .facet({ wrap: "year" })
  .scaleColorBrewer({ palette: "Dark2", domain: ["4", "f", "r"] })
  .theme("minimal")
  .labs({
    title: "Highway fuel economy by engine size",
    x: "Engine size (litres)",
    y: "Miles per gallon",
    color: "Drive",
  })
  .spec();

console.log(renderToSVGString(spec, { width: 640, height: 400 }));
```

```r fragment
library(ggplot2)

ggplot(mpg, aes(x = displ, y = hwy)) +
  geom_point(aes(color = drv), alpha = 0.6) +
  geom_smooth(method = "loess", color = "#333333") +
  facet_wrap(~year) +
  scale_color_brewer(palette = "Dark2") +
  theme_minimal() +
  labs(
    title = "Highway fuel economy by engine size",
    x = "Engine size (litres)",
    y = "Miles per gallon",
    color = "Drive"
  )
```

:::

:::chart fuel-economy

`domain` sets color order. ggplot2 sorts discrete values; ggts keeps row order on axes and legends.

## Aesthetics

A string names a column. An object with `value` is a constant.

| ggplot2                                        | ggts                                                  |
| ---------------------------------------------- | ----------------------------------------------------- |
| `aes(x = displ, y = hwy)`                      | `aes={{ x: "displ", y: "hwy" }}`                      |
| `geom_point(aes(color = drv))`                 | `<GeomPoint aes={{ color: "drv" }} />`                |
| `geom_point(color = "#333333")`                | `<GeomPoint aes={{ color: { value: "#333333" } }} />` |
| `geom_line(aes(group = model))`                | `<GeomLine aes={{ group: "model" }} />`               |
| `geom_point(aes(color = NULL))`                | `<GeomPoint aes={{ color: null }} />`                 |
| `geom_histogram(aes(y = after_stat(density)))` | `<GeomHistogram aes={{ y: { stat: "density" } }} />`  |
| `aes(x = factor(cyl))`                         | `<ScaleXDiscrete />`                                  |

## Mark layers

`geom_point()` is `<GeomPoint />` in React and Svelte, and `.geomPoint()` in TypeScript. Arguments
become props.

| ggplot2                                  | ggts                                    |
| ---------------------------------------- | --------------------------------------- |
| `geom_point(alpha = 0.6)`                | `<GeomPoint alpha={0.6} />`             |
| `geom_histogram(bins = 20)`              | `<GeomHistogram bins={20} />`           |
| `geom_col(position = "dodge")`           | `<GeomCol position="dodge" />`          |
| `geom_smooth(method = "lm", se = FALSE)` | `<GeomSmooth method="lm" se={false} />` |
| `geom_text(aes(label = model))`          | `<GeomText aes={{ label: "model" }} />` |
| `geom_hline(yintercept = 20)`            | `<GeomHline yintercept={20} />`         |
| `geom_jitter(width = 0.2)`               | `<GeomJitter width={0.2} />`            |
| `geom_point(data = suvs)`                | `<GeomPoint data={suvs} />`             |

The [geoms reference](/reference/geoms) lists the props of each geom.

## Grammar layers

| ggplot2                                             | ggts                                                |
| --------------------------------------------------- | --------------------------------------------------- |
| `labs(title = "Fuel economy", x = "Engine size")`   | `<Labs title="Fuel economy" x="Engine size" />`     |
| `guides(color = guide_legend(title = "Drive"))`     | `<GuideLegend channel="color" title="Drive" />`     |
| `guides(color = guide_legend(position = "bottom"))` | `<GuideLegend channel="color" position="bottom" />` |
| `guides(color = "none")`                            | `<GuideNone channel="color" />`                     |
| `guides(x = guide_axis(title = "Year"))`            | `<GuideAxis channel="x" title="Year" />`            |

## Stats

`stat` is a prop of the geom. A geom registers one stat, its default. For another stat, import
`registerAll` from `@ggts-sh/react` or `@ggts-sh/svelte` and call it once before the first render.

| ggplot2                            | ggts                                       |
| ---------------------------------- | ------------------------------------------ |
| `stat_summary(fun.data = mean_se)` | `<GeomPointrange stat="summary" />`        |
| `stat_ecdf()`                      | `<GeomLine stat="ecdf" curve="step-hv" />` |
| `stat_bin(geom = "line")`          | `<GeomLine stat="bin" />`                  |
| `stat_ellipse(type = "norm")`      | `<GeomPath stat="ellipse" />`              |

The [stats reference](/reference/stats) lists each stat and its `after_stat` columns.

## Scales

`limits` is `domain`, and `labels` takes a format string.

| ggplot2                                                        | ggts                                                                       |
| -------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `scale_x_log10()`                                              | `<ScaleXLog10 />`                                                          |
| `scale_y_continuous(limits = c(0, 50))`                        | `<ScaleYContinuous domain={[0, 50]} />`                                    |
| `scale_x_continuous(breaks = c(2, 4, 6))`                      | `<ScaleXContinuous breaks={[2, 4, 6]} />`                                  |
| `scale_y_continuous(labels = scales::percent)`                 | `<ScaleYContinuous labels=".0%" />`                                        |
| `scale_x_date(date_labels = "%Y")`                             | `<ScaleXDate dateLabels="%Y" />`                                           |
| `scale_color_brewer(palette = "Dark2")`                        | `<ScaleColorBrewer palette="Dark2" />`                                     |
| `scale_color_manual(values = c(f = "#1b9e77", r = "#d95f02"))` | `<ScaleColorManual domain={["f", "r"]} values={["#1b9e77", "#d95f02"]} />` |
| `scale_fill_viridis_c()`                                       | `<ScaleFillViridisC />`                                                    |

## Facets

| ggplot2                                 | ggts                                          |
| --------------------------------------- | --------------------------------------------- |
| `facet_wrap(~class, ncol = 3)`          | `<FacetWrap field="class" ncol={3} />`        |
| `facet_wrap(~class, scales = "free_y")` | `<FacetWrap field="class" scales="free_y" />` |
| `facet_grid(drv ~ year)`                | `<FacetGrid rows="drv" cols="year" />`        |

## Coordinates

`coordTransform()` comes from `@ggts-sh/spec`. Add that package to your project.

| ggplot2                                         | ggts                                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------------------------ |
| `coord_flip()`                                  | `<CoordFlip />`                                                                      |
| `coord_fixed(ratio = 1)`                        | `<CoordFixed ratio={1} />`                                                           |
| `coord_polar(theta = "y")`                      | `<CoordPolar theta="y" />`                                                           |
| `coord_radial(theta = "y", inner.radius = 0.5)` | `<CoordRadial theta="y" innerRadius={0.5} />`                                        |
| `coord_sf()`                                    | `<CoordSf />`                                                                        |
| `coord_transform(x = "log10")`                  | `<Coord value={coordTransform({ x: "log10" })} />`                                   |
| `coord_cartesian(xlim = c(2, 5))`               | `<Coord value={coordTransform({ x: { transform: "identity", limits: [2, 5] } })} />` |

Both `@ggts-sh/react` and `@ggts-sh/svelte` export `<CoordPolar />` as an alias for
`<CoordRadial />` with `clip` defaulting to `true` and `direction: -1` mapped to `reverse: "theta"`.
Prefer `<CoordRadial />` for partial arcs, `innerRadius`, and `reverse`.

## Themes

| R                                             | ggts                             |
| --------------------------------------------- | -------------------------------- |
| `theme_gray()`                                | `<ThemeGray />`                  |
| `theme_minimal(base_size = 14)`               | `<ThemeMinimal fontSize={14} />` |
| `theme(panel.grid.major.x = element_blank())` | `<Theme gridX={false} />`        |
| `ggthemes::theme_economist()`                 | `<ThemeEconomist />`             |
| `hrbrthemes::theme_ipsum()`                   | `<ThemeHrbr />`                  |

[Themes](/themes) shows every theme on a chart.

## Differences

- Without a theme, ggts draws a white panel and horizontal grid lines, not `theme_gray()`.
- Without a color scale, ggts uses the `observable10` palette, not `scale_color_hue()`.
- `size` and `linewidth` are in pixels, not millimeters. The `size` of a point is its radius.
- A discrete color scale has no `labels`. Rename the values in the data.
- For a group of 1,000 rows or more, `<GeomSmooth />` fits a line. ggplot2 fits a GAM.
- ggts has no `geom_contour_filled()` and no `geom_errorbarh()`.
