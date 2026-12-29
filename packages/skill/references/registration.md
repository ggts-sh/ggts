# Registration reference

## Registration (call these)

The `@ggts-sh/core` barrel is side-effect-free. A missing opt-in throws
`not registered in this build` and names the fix. **Default for agents:**
call `registerAll()` once at startup for every spec-driven, `layers`,
`<GGPlot spec>`, `runPipeline`, or `renderToSVGString` path. Do not invent
a lean register list unless the user asked for a small bundle.

`ggts render` already registers the full grammar. Svelte **children**
self-register only the piece they are.

| Surface                                                             | What is already registered                                                                                                                                       | What you must still call                                                                                                               |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `<Geom*>` child                                                     | that geom + its **default** stat; text/label also register repel                                                                                                 | `register<Family>()` for a `stat="…"` override (from `@ggts-sh/svelte`) — e.g. `<GeomErrorbar stat="summary" />` → `registerSummary()` |
| `<ScaleXDate>` / `<ScaleYDatetime>` / other Temporal scale children | `installTemporal()`                                                                                                                                              | nothing                                                                                                                                |
| `<GGPlot>` from `@ggts-sh/react` or `@ggts-sh/svelte`               | `registerBasic()` + `installCandidates()` (identity geoms/stats, color/style kinds, band-axis planner, facets, coord transforms, polar coords, host hit-testing) | `registerAll()` for specialty geoms/stats; `installTemporal()` for spec/`layers` temporal charts that have no Temporal child           |
| `<GGPlot>` from `@ggts-sh/react/lean` or `@ggts-sh/svelte/lean`     | `installCandidates()` only                                                                                                                                       | every family the chart uses (list below), or `registerAll()`                                                                           |
| `@ggts-sh/core/render` import                                       | same basic tier as `registerBasic()`                                                                                                                             | specialty families + Temporal                                                                                                          |
| `@ggts-sh/core/temporal` import                                     | Temporal polyfill + guides                                                                                                                                       | the rest of the grammar                                                                                                                |
| CLI `ggts render`                                                   | full grammar                                                                                                                                                     | nothing                                                                                                                                |

**Spec-driven Temporal:** ISO strings with no explicit temporal options keep
the lean UTC path. Charts driven through `spec` or `layers` have no Temporal
child. Call `installTemporal()` (from `@ggts-sh/svelte` or `@ggts-sh/core`)
or `registerAll()` when those charts set `type: "time"`, a named parser,
timezone, date interval, or full Temporal guide planning.

**Lean entries** are opt-in per family: `@ggts-sh/core/headless` +
`@ggts-sh/core/headless/register`, `@ggts-sh/react/lean`, and
`@ggts-sh/svelte/lean`. Both lean host entries export every function below.
One import from `@ggts-sh/react` or `@ggts-sh/svelte` anywhere in the app
brings back `registerBasic()`. One forgotten call fails at render:

- Basic geoms: `registerBasicPoints()`, `registerBasicLines()`,
  `registerBasicAreas()`, `registerBasicBars()`, `registerBasicRects()`,
  `registerBasicGlyphs()`, `registerBasicSegments()`.
- Specialty geoms/stats (same names from `@ggts-sh/core`, `@ggts-sh/react`,
  and `@ggts-sh/svelte`): `registerAbline()`, `registerAlign()`, `registerBin()`,
  `registerBin2d()`, `registerBoxplot()`, `registerConnect()`,
  `registerContour()`, `registerCrossbar()`, `registerCurve()`,
  `registerDensity()`, `registerDensity2d()`, `registerDensity2dFilled()`,
  `registerDotplot()`, `registerEcdf()`, `registerEllipse()`,
  `registerErrorbar()`, `registerFunction()`, `registerHex()`,
  `registerLinerange()`, `registerManual()`, `registerMap()`,
  `registerPointrange()`, `registerPolygon()`, `registerQq()`,
  `registerQqLine()`, `registerQuantile()`, `registerRaster()`, `registerRepel()`,
  `registerRug()`, `registerSf()`, `registerSfLabel()`, `registerSfText()`,
  `registerSmooth()`, `registerSpoke()`, `registerSummary()`,
  `registerSummaryBin()`, `registerSummaryRolling()`, `registerTile()`,
  `registerUnique()`, `registerViolin()`.
- Color: `registerDefaultOrdinalColor()` for the built-in palette or an
  explicit `range`. A named **categorical** scheme (`observable10`,
  `colorblind`, `Dark2`, …) needs `registerOrdinalColor()`. A named
  **sequential or diverging** scheme (`viridis`, `inferno`, `Blues`, `RdBu`,
  Crameri `batlow`, cyclic `romaO`, …) needs `registerSequentialColor()`
  — a sequential name with no `type` infers sequential, so
  `registerOrdinalColor()` is not enough. Cyclic `*O` names are sequential
  only. Explicit `type: "ordinal"` (including discrete sampling of a
  non-cyclic sequential name) still needs `registerOrdinalColor()`. Other kinds:
  `registerBinnedColor()`, `registerManualColor()`,
  `registerIdentityColor()`.
- Style: `registerNumericStyle()` (size / linewidth / alpha),
  `registerFiniteStyle()` (shape / linetype).
- Band axes: `registerBandGuide()` for categorical x/y.
- Facets, coordinate transforms, and polar coordinates: `registerFacets()` for
  facet wrap/grid layout and strip contrast, `registerCoordTransform()` for
  `coordTransform()` projection and tessellation, and `registerPolar()` for
  polar/radial coordinates (calls `registerCoordTransform()`).
  `<Facet>`, `<FacetWrap>`, `<FacetGrid>`, `<CoordPolar>`, and `<CoordRadial>`
  self-register in Svelte and React; `<CoordTransform>` self-registers in
  Svelte.
- Legends: `registerDiscreteLegend()` / `registerContinuousLegend()` (the
  matching color register also pulls these).
- Named themes: `@ggts-sh/core/headless` resolves only `default` and `void`.
  `dark`, `minimal`, and the rest need `@ggts-sh/core` or
  `@ggts-sh/core/render` — not a `register*()` call. The lean host entries
  resolve every named theme.

`registerAll()` covers every stat frame, every geom batch, repel positioning, every color kind
(with catalogs), every style kind, the band-axis planner, facets, coord transforms, polar
coordinates, Temporal, and interaction candidates. `registerBasic()` covers identity charts,
facets, coord transforms, and polar coordinates; it does not install Temporal or specialty
geoms/stats.
