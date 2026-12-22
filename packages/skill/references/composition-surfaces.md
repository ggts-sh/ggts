<!-- Source of truth: packages/svelte/src/lib/index.ts (component exports), packages/svelte/src/lib/plot-props.ts, packages/svelte/src/lib/layers/ (merge semantics, grammar-families). Theme roster lives in themes.md (asserted complete by scripts/skill-content/inventory.test.ts). -->

# Composition surfaces: coords, facets, guides, labs

Every surface here is a **grammar layer** (non-mark `Layer` kind). Each exists
in three equivalent forms: a key in the JSON `PortableSpec`, a removed
`<GGPlot>` prop (gone since 0.13.0; codemod rewrites old sources), and a
declaration-only child component
(canonical in Svelte). Child components emit no markup, register on init via
`createPlotLayer` / `registerPlotLayer`, unregister on destroy, and are inert
without a `<GGPlot>` ancestor.

**Ontology:** scale, theme, coord, facet, labs, guides, and legend **are
layers**. PortableSpec’s top-level `layers[]` array holds marks only; these
families fold into sibling keys. That is wire format, not “not a layer.”

## Themes

Full product roster (33 names), appearance editions, shells, and role/layout
overrides: [themes.md](themes.md). Theme is a REPLACE family (last registration
wins) — see replace-vs-merge below.

## Coords

Components: `Coord` (escape hatch, `value: CoordSpec | "flip"`), `CoordFlip`,
`CoordCartesian`, `CoordTransform`, `CoordFixed`, `CoordEqual` (alias of
`CoordFixed`), `CoordSf`, `CoordRadial`, `CoordPolar` (ggplot2 `coord_polar`
alias shell — prefer `CoordRadial` for new work). `<CoordCartesian/>`
registers `{"type":"cartesian"}`, which `normalize()` drops when bare — use
it to clear an earlier coord under REPLACE. JSON forms:

```json fragment
"coord": {"type": "flip"}
```

```json fragment
"coord": {
  "type": "transform",
  "x": {"transform": "log10", "limits": [1, 1000], "reverse": false, "expand": true},
  "y": {"transform": "sqrt"},
  "clip": true
}
```

```json fragment
"coord": {
  "type": "radial",
  "theta": "y",
  "innerRadius": 0.4,
  "expand": false
}
```

- Coord transform runs AFTER stats and scale training (scale `transform` runs
  before stats). It preserves stat inputs; coordinate `limits` are a viewport —
  they never remove rows or recompute statistics. `expand` (default true) adds
  a 5% display expansion to explicit limits; `clip` (default true) clips marks
  to the panel.
- Non-identity coordinate transforms require continuous, non-temporal
  position scales on the transformed axes.
- `{"type": "fixed", "ratio": 1}`: ratio is physical y-unit length divided by
  physical x-unit length (default 1). Layout fits the largest centered data
  rectangle after chart chrome. Fixed-aspect coords reject free positional
  facet scales (`coord-fixed-free-scales` error).
- `{"type": "sf"}` (`<CoordSf/>`): fixed-aspect coords for already-projected
  map data; no CRS reprojection in v1. Accepts `ratio` like fixed.
- `{"type": "radial", …}` (`<CoordRadial/>`, helpers `coordRadial` /
  `coord_radial`): polar coordinates (ggplot2 `coord_radial`). Maps one
  aesthetic to angle and the other to radius — pie, coxcomb, polar scatter.
  Options: `theta` (`"x"` default | `"y"` for pie), `start` / `end` (radians
  from 12 o'clock; default full circle), `innerRadius` (0–1 fraction, donut
  hole), `expand` (default true; false for pie/coxcomb), `clip` (default
  off), `reverse` (`"none"` | `"theta"` | `"r"` | `"thetar"`),
  `thetaLimits` / `rLimits`. Full-circle panels use a square data rectangle.
  Equivalent skins: JSON ≡ `coordRadial({…})` ≡ `.coordRadial({…})` ≡
  `<CoordRadial …/>`.
- `CoordPolar` / `coordPolar` / `coord_polar`: superseded ggplot2
  `coord_polar` alias. Emits `{ type: "radial", clip: true, … }`;
  `direction: -1` maps to `reverse: "theta"`. Prefer `<CoordRadial/>` for
  partial arcs, inner radius, and reverse.

## Facets

Components: `Facet` (full `FacetInput` surface), `FacetWrap` (`field`,
`ncol?`, `scales?`, `strip?`), `FacetGrid` (`rows?`, `cols?`, `scales?`,
`strip?`). `field`/`rows`/`cols` accept a bare string or
`{ field, levels?, labels? }` for authored panel order and strip text. Wrap
form is mutually exclusive with rows/cols; a bare `<Facet/>` fails validate
with `facet-form-missing`.

```json fragment
"facet": {"wrap": {"field": "region"}, "ncol": 3, "scales": "free_y",
          "strip": {"position": "top", "show": true}}
```

- Panels partition the data BEFORE stats and positions run — each panel
  computes its own counts, bins, and stacks.
- `scales`: `"fixed"` (default — panels share both positional scales) |
  `"free"` | `"free_x"` | `"free_y"`. Discrete color/fill assignments are
  ALWAYS global (one legend), whatever `scales` says.
- `strip`: `position` `"top"` (default) | `"bottom"` | `"left"` | `"right"`
  (left/right strips take layout space rather than overlaying the panel);
  `show` (default true) — set false when direct labels are authored elsewhere.

## Multi-chart layout review

Allocate space by chart density and comparison relationships when composing
independent charts into a dashboard:

- Targets, not requirements: size a time-series panel near 2:1 (width:height).
  Cleveland's banking to 45° is the reference for how line slopes read, not a
  guarantee that one ratio suits every series or comparison.
- Give dense time series and long-category charts a full-width or otherwise
  spacious panel instead of forcing every chart into a 2×2 grid.
- With `width="container"`, derive the height from the measured width plus the
  chart's chrome (axes, legend, titles), then inspect the final rendered panel.
  A fixed height stretches the panel ratio as the container grows.
- Intentional strips (sparklines, event bands) set `theme.panelAspect: "free"`.
  The escape is a theme field; there is no host `aspect` prop. Without it,
  renders warn non-blockingly with `panel-aspect-extreme` when a panel exceeds
  4:1 or falls under 0.25:1, and `panel-height-share-low` when the panel gets
  under half the plot height. Fixed, sf, and radial coordinates are excluded.
- Choose panel spans from density and which charts readers compare. Repetition
  of an appropriate encoding across panels is not a defect.
- Align shared label gutters and keep heights matched within a comparison row;
  mismatched fixed heights distort visual comparisons.
- Inspect the whole dashboard and each chart at its final rendered size.
  Repeat both inspections after resizing or responsive reflow.

## Guides, legend, labs

Guides are keyed by aesthetic channel: `x`, `y`, `color`, `fill`, `size`,
`linewidth`, `alpha`, `shape`, `linetype`. Components: `Guides`
(escape hatch, `value: GuidesSpec`), plus one shell per guide type carrying a
`channel` prop — `GuideAxis` (channels `x`/`y` only), `GuideLegend`,
`GuideColorbar`, `GuideColorsteps` (non-position channels), `GuideNone` (any
channel). `<GuideLegend channel="color" position="bottom"/>` assembles
`guides: {"color": {"type": "legend", "position": "bottom"}}`.

- Top-level `guides` override a scale-local `guide`.
- Shared options: `title`, `theme`, `collision`; non-position guides add
  integer `order` (placement rank), `position` `"auto"|"right"|"bottom"`,
  `direction` `"auto"|"vertical"|"horizontal"`, and `force` (show a guide
  suppressed by default, e.g. identity scales). `right` and `bottom` remain
  the supported explicit placements.
- Legend guides add `titlePosition`: `"top" | "bottom" | "left" | "right"`.
  `left` and `right` put the title on the key row of a horizontal legend and
  remove the separate title row height. `top` restores the previous
  title-above-the-keys arrangement. The theme field
  `legendTitlePosition` supplies the plot-wide default. When omitted, a
  horizontal legend uses `left` only if its title and every key fit one row
  untruncated; otherwise it uses `top`. Vertical legends default to `top`.
  A guide-level `titlePosition` wins over the theme field.
- Axis `collision`: on a horizontal band `x` axis, `auto` uses measured
  band-label escalation and `ellipsis` forces single-line labels truncated to
  fit. `preserve` keeps full single-line labels on either axis even when they
  overlap or overflow. Setting any explicit collision value drops a scale-local
  band guide pin; omitting `collision` leaves that pin in place, so the default
  `auto` behavior does not override it. A `y` axis `ellipsis` value does not
  select a separate band-collision path.
- `GuideThemeSpec` bounds one guide's presentation:

  | Option              | Range  | Controls                                              |
  | ------------------- | ------ | ----------------------------------------------------- |
  | `titleSize`         | 8–32   | Guide title font size                                 |
  | `labelSize`         | 8–24   | Guide label font size                                 |
  | `keyGap`            | 0–32   | Gap between a key and its label                       |
  | `itemGap`           | 0–64   | Horizontal gap between adjacent discrete legend items |
  | `rowGap`            | 0–32   | Gap between legend rows                               |
  | `blockGap`          | 0–64   | Gap between guide blocks                              |
  | `colorbarThickness` | 4–48   | Colorbar thickness                                    |
  | `colorbarLength`    | 48–512 | Colorbar length                                       |

- Responsive rule: `auto`-positioned non-position guides move below the panel
  when the viewport is 480px wide or less, or when a right guide would leave
  under 320px of panel (after an estimated 80px of other chrome).
- For long legends, shorten series names, remove redundant guide titles, use
  direct labels where practical, or reduce the series/small-multiple structure.
  Keep labels readable; change the content or layout before shrinking text.
- Multi-layer discrete guides that map the same field with compatible scale and
  guide settings merge automatically into one legend with composite keys. Keep
  shared titles/positions/directions aligned so parallel guides merge instead
  of triggering `unmerged-parallel-guides`, and omit embedded Unicode shapes or
  line-style tags from legend labels (`unicode-shape-in-legend-label`).
- On hosts, `<GuideLegend>` and `<GuideColorsteps>` also accept opt-in `focus`
  and `filter` interaction props — see [interactions.md](interactions.md).
- `<Legend order="stable-domain"|"present-first-seen"|"sorted"/>` is the
  plot-wide legend ENTRY-SORT enum (default `stable-domain`; ordering never
  changes color assignments). Distinct from `<GuideLegend order={2}/>`, a
  per-aesthetic integer placement rank — same word, unrelated concepts.
- `Labs` takes flat string props: `title`, `subtitle`, `caption`, `x`, `y`,
  `color`, `fill`, `size`, `linewidth`, `alpha`, `shape`, `linetype`. The
  spec type is re-exported from `@ggts-sh/svelte` as `LabsSpec`.
  Give each text field one role: title names what the chart shows (measure and
  scope) cleanly rather than narrating conclusions or selling numbers; optional
  subtitle adds brief contextual scope (population, period, or units) rather
  than a list of caveats; caption carries only a source credit or required
  legal note. Omit the caption unless attribution or a required disclaimer is
  needed. Keep adjacent disclosures, axis titles, subtitle content, and hedging
  prose out of the caption; never use it for commentary, chart narration, or
  notes from the build process.
  Default tooltips and humanized axis/legend titles also read from `labs`, so
  concise field labels improve both chart chrome and tooltip content.
- **Heading alignment, wrapping, and horizontal y-axis titles:** titles,
  subtitles, and captions wrap losslessly into measured SVG lines at narrow
  widths across headless, React, and Svelte renderers. Control alignment with
  `theme.titlePosition` (`"panel"` default | `"plot"`), `theme.captionPosition`
  (`"plot"` default | `"panel"`), and `theme.captionAlign` (`"left"` in the
  edition-4 web default | `"right"` in edition 3 and print-parity themes). Set
  `theme.yTitlePosition: "top"` to draw the vertical-axis title horizontally
  above the panel grid (and above top facet strips) while reclaiming the
  rotated left-margin gutter — see [themes.md](themes.md).

```svelte fragment
<GGPlot
  data={rows}
  aes={{ x: "cat", y: "val", fill: "group" }}
  layers={[{ geom: "col" }]}
>
  <CoordFlip />
  <FacetWrap field="region" ncol={2} />
  <ThemeMinimal />
  <Labs title="Sales by category" x="Category" y="Sales" />
  <GuideLegend channel="fill" position="bottom" />
  <Legend order="sorted" />
</GGPlot>
```

Equivalent complete JSON spec:

```json complete
{
  "data": {
    "values": [
      { "cat": "a", "val": 3, "group": "g1", "region": "west" },
      { "cat": "b", "val": 5, "group": "g2", "region": "west" },
      { "cat": "a", "val": 2, "group": "g1", "region": "east" },
      { "cat": "b", "val": 4, "group": "g2", "region": "east" }
    ]
  },
  "layers": [
    {
      "geom": "col",
      "aes": {
        "x": { "field": "cat" },
        "y": { "field": "val" },
        "fill": { "field": "group" }
      }
    }
  ],
  "coord": { "type": "flip" },
  "facet": { "wrap": { "field": "region" }, "ncol": 2 },
  "theme": "minimal",
  "labs": { "title": "Sales by category", "x": "Category", "y": "Sales" },
  "guides": { "fill": { "type": "legend", "position": "bottom" } },
  "legend": { "order": "sorted" }
}
```

## Replace-vs-merge semantics (child layers)

- The `spec` prop wins over everything — when set, all other props and all
  children are ignored.
- Mark layers: the `layers` prop, when set, is used INSTEAD of geom children.
  Otherwise geom children register in document order, and registration order
  is z-order (first = bottom).
- Grammar (non-mark) families fold onto the builder in registration order —
  later siblings beat earlier ones.
- REPLACE families — `coord`, `facet`, `theme`: the last registration fully
  replaces earlier ones (and any matching prop). Two or more children of one
  kind emit a `DUPLICATE_PLOT_LAYER` advisory.
- Scales merge per-channel; two scale children configuring the same channel
  emit `DUPLICATE_SCALE_CHANNEL` (note British/American spellings write the
  same channel: `<ScaleColorDiscrete/>` and `<ScaleColourContinuous/>` both
  configure `color`).
- `labs`, `guides`, `legend` are keyed-MERGE families: siblings touching
  different keys all survive; a colliding key emits `DUPLICATE_MERGE_KEY` and
  the later child's value wins. The value at a key is replaced whole — a
  guide child never field-merges into another guide object for that channel.
- All three advisory codes arrive through `ondiagnostic` with severity
  `"advisory"`; the chart still renders.
- Grammar children emit no markup and are inert without a `<GGPlot>` ancestor.
