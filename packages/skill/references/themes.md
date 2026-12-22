<!-- Source of truth: packages/spec/src/schema-names.ts (THEME_NAMES, THEME_NAME_ALIASES), packages/spec/src/schema-decls-guides-theme.ts (ThemeSpec), packages/core/src/theme-builtins.ts (token maps), packages/core/src/editions.ts, packages/svelte/src/lib (Theme* shells), packages/react/src/themes.tsx. Inventory table and ThemeSpec roles are asserted complete by scripts/skill-content/. -->

# Themes

JSON form: `"theme": "minimal"` (a registered name) or a theme object —
optional `"name"` base plus role overrides, e.g.
`{"name": "dark", "ink": "#eee"}`. `grey` and `gray` are registered aliases of
`ggplot2` (same token map). Theme is a REPLACE grammar family on `<GGPlot>`
(last child wins) — merge rules live in
[composition-surfaces.md](composition-surfaces.md).

## Appearance editions

`normalize()` stamps the current appearance edition (`edition: 4`) on unstamped
specs so later default improvements never restyle existing stamped specs.

- **Edition 4 (current default):** updates the unnamed `default` theme to align
  captions left (`captionAlign: "left"`). Edition-3 specs and explicit
  print-parity themes keep `captionAlign: "right"`.
- **Edition 3 (web-native `default`):** separated `default` from `hrbr` with a
  `system-ui` font stack, `fontWeight: 400`, `titleWeight: 600`,
  `subtitleWeight: 400`, muted `subtitleColor: "#4d4d4d"` (derives from
  `axisText` overrides unless `subtitleColor` is set explicitly),
  `captionSize: 11`, dotted y-only grid (`gridX: false`,
  `gridDasharray: "2 4"`), and `axisLineX: true`. SVG output sets
  `font-variant-numeric="tabular-nums"`.
- **Print-parity named themes** (`hrbr`, `minimal`, `economist`, …) keep their
  token maps across editions 2–4; pass `"theme": "hrbr"` (or `<ThemeHrbr />`)
  for the pre-edition-3 hrbrthemes look.

## Product themes (33)

| Name                    | Look                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------- |
| default                 | web-native edition-4 base: system-ui font, muted subtitleColor, dotted y-only grid, x axis line, left-aligned caption |
| light                   | light grid, thin panel border, x/y ticks                                                                              |
| dark                    | dark paper and panel, light ink                                                                                       |
| minimal                 | light grid only, no ticks or border                                                                                   |
| ggplot2                 | classic grey panel, white grid                                                                                        |
| classic                 | no grid, black axis lines and ticks                                                                                   |
| bw                      | white panel, grey grid, black rectangular border (print/B&W)                                                          |
| hrbr                    | print-parity hrbrthemes base: Roboto Condensed, hairline x+y grid, no axis lines, right-aligned caption               |
| few                     | no grid, thin panel border (Stephen Few)                                                                              |
| clean                   | dashed y grid only, axis lines and ticks                                                                              |
| fivethirtyeight         | grey paper and panel, white grid, blue accent                                                                         |
| economist               | pale blue paper, white grid, x ticks, red accent                                                                      |
| tufte                   | monochrome ink, no grid                                                                                               |
| linedraw                | black-on-white line art: hairline black grid, black border                                                            |
| void                    | no axes, grid, or panel chrome; marks and legends remain                                                              |
| sparkline               | chrome-free marks with collapsed margins; `labelsX: true` adds x labels                                               |
| stata                   | Stata s2color: bluish-gray plot region, white panel, y-grid                                                           |
| stata_s1color           | Stata s1color: white panel with black border, light y-grid                                                            |
| solarized               | Solarized light: cream panel, muted base1 chrome, blue accent                                                         |
| solarizeddark           | Solarized dark: deep teal panel, muted base01 chrome, blue accent                                                     |
| economist_white         | Economist Graphic Detail: white panel, gray grid, light-gray paper                                                    |
| solarized_2             | Solarized grey-style variant: base2 panel, base3 grid, no frame                                                       |
| solarized_2dark         | solarized_2 on dark base tones                                                                                        |
| wsj                     | Wall Street Journal: brown paper, dotted black y-grid, x line + ticks                                                 |
| hc                      | Highcharts default: y-only #D8D8D8 grid on white, no border                                                           |
| hcdark                  | Highcharts darkunica: #2a2a2b paper, #707073 y-grid                                                                   |
| pander                  | pander: dashed grey grid and ticks, bold title on white                                                               |
| base                    | base R: black frame and ticks, no grid, bold title                                                                    |
| igray                   | inverse gray: white panel, gray90 surround and grid                                                                   |
| map                     | every axis/panel/grid element blank — marks only, for maps                                                            |
| solid                   | nothing but marks — every non-geom element removed                                                                    |
| grey (alias of ggplot2) | UK theme_grey                                                                                                         |
| gray (alias of ggplot2) | US theme_gray                                                                                                         |

The internal `test` theme exists for snapshots only — not a product surface;
do not document or recommend it.

**Headless named themes:** `@ggts-sh/core/headless` resolves only `default`
and `void`. A named catalog theme (`dark`, `minimal`, `economist`, …) on that
entry throws. Use `@ggts-sh/core` or `@ggts-sh/core/render` (or pass the
full editions table). This is not a `register*()` call. Full inventory:
SKILL.md Registration.

## Component shells and role overrides

Both `@ggts-sh/svelte` and `@ggts-sh/react` export one named shell per product
theme — `ThemeDefault`, `ThemeLight`, `ThemeDark`, `ThemeMinimal`,
`ThemeGgplot2`, `ThemeClassic`, `ThemeBw`, `ThemeHrbr`, `ThemeFew`,
`ThemeClean`, `ThemeFivethirtyeight`, `ThemeEconomist`, `ThemeTufte`,
`ThemeLinedraw`, `ThemeVoid`, `ThemeSparkline`, `ThemeStata`,
`ThemeStatas1color`, `ThemeSolarized`, `ThemeSolarizeddark`,
`ThemeEconomistwhite`, `ThemeSolarized2`, `ThemeSolarized2dark`, `ThemeWsj`,
`ThemeHc`, `ThemeHcdark`, `ThemePander`, `ThemeBase`, `ThemeIgray`,
`ThemeMap`, `ThemeSolid`, `ThemeGrey`, `ThemeGray` — plus
`<Theme name={dynamicName} />` for reactive names.

Every shell, `<Theme>`, and JSON `ThemeSpec` object accepts these overrides
(color roles also publish `--gg-<role>` CSS custom properties so hosts can
restyle without re-rendering):

- **Color and surface roles:** `ink`, `paper` (`"none"` for transparent),
  `accent`, `grid`, `panel`, `letterboxFill`, `axisText`, `subtitleColor`,
  `axisLine`, `tickColor`, `panelBorder`, `stripFill`, `stripText`.
- **Interaction and tooltip roles:** `interactionInk`, `interactionMuted`
  (0–1 opacity), `focusRing`, `crosshair`, `selectionFill`, `selectionStroke`,
  `tooltipPaper`, `tooltipInk`, `tooltipBorder`, `toolActive`.
- **Typography:** `fontFamily`, `fontSize`, `axisTextSize`, `fontWeight`,
  `titleSize`, `titleWeight`, `subtitleSize`, `subtitleWeight`,
  `axisTitleSize`, `axisTitleWeight`, `guideTitleSize`, `captionSize`,
  `stripSize`, `stripWeight`.
- **Heading, axis, and layout placement:**
  - `titlePosition`: `"panel"` (default, aligns title and subtitle to the panel
    edge) or `"plot"` (aligns to the outer figure edge).
  - `captionPosition`: `"plot"` (default, aligns to the outer figure) or
    `"panel"` (aligns to the panel grid).
  - `captionAlign`: `"left"` (edition-4 web default) or `"right"` (edition-3
    and print-parity themes). Titles, subtitles, and captions wrap losslessly
    into measured SVG lines within their selected boundary across headless,
    React, and Svelte renderers.
  - `yTitlePosition`: `"rotated"` (default, vertical title beside the y-axis)
    or `"top"` (horizontal title above the panel grid and any top facet strips;
    reclaims the rotated left-margin gutter in single-panel and faceted plots).
  - `legendTitlePosition`: `"top" | "bottom" | "left" | "right"` (plot-wide
    default; omit for adaptive placement; guide-level `titlePosition` wins).
  - `panelAspect`: `"auto"` (default, warns on extreme ratios) or `"free"`
    (silences `panel-aspect-extreme` / `panel-height-share-low` for intentional
    strips).
- **Legend and chrome geometry:** `legendKeySize`, `legendKeyGap`,
  `legendRowGap`, `guideBlockGap`, `colorbarThickness`, `colorbarLengthMin`,
  `axisLineWidth`, `tickWidth`, `tickLength`, `gridWidth`, `panelBorderWidth`,
  `gridDasharray`, `axisLineX`, `axisLineY`, `ticksX`, `ticksY`, `labelsX`,
  `labelsY`, `gridX`, `gridY`, `showPanelBorder`.

```svelte fragment
<GGPlot data={rows} aes={{ x: "displ", y: "hwy" }} layers={[{ geom: "point" }]}>
  <ThemeEconomist yTitlePosition="top" titlePosition="plot" />
</GGPlot>
```

```json complete
{
  "data": {
    "values": [
      { "displ": 1.8, "hwy": 29 },
      { "displ": 3.5, "hwy": 26 }
    ]
  },
  "layers": [
    {
      "geom": "point",
      "aes": { "x": { "field": "displ" }, "y": { "field": "hwy" } }
    }
  ],
  "theme": {
    "name": "economist",
    "yTitlePosition": "top",
    "titlePosition": "plot"
  }
}
```
