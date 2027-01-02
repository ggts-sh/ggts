---
name: ggts
description: Build data visualizations with ggts, a grammar-of-graphics charting library (ggplot2 semantics, React and Svelte 5 components, TypeScript builders, JSON specs, headless SVG rendering). Use whenever creating, editing, validating, or debugging charts, plots, statistical graphs, scatter plots, bar charts, histograms, line charts, boxplots, density plots, violins, heatmaps, maps, faceted/small-multiple charts, or data visualization in a JavaScript/TypeScript/React/Svelte project; when code imports from "@ggts-sh/react", "@ggts-sh/svelte", "@ggts-sh/spec", or "@ggts-sh/core"; when composing GGPlot with Geom*/Scale*/Theme*/Facet*/Coord*/Guide*/Labs children; when emitting a ggts plot spec JSON; or when rendering charts server-side/headless to SVG.
---

# ggts

ggts is a fast agent-native implementation of the grammar of graphics in
TypeScript, inspired by ggplot2, with headless rendering and React and Svelte
adapters. A chart spec carries the same grammar between surfaces.

## Outside ggts

ggts does not support node-link diagrams or compute graph layouts
(force-directed, layered, or circular). For a node-link request, state this
limit before writing a spec. Use a graph library the user picks, or offer:

- An adjacency matrix: `tile`, with rows and columns sorted by cluster or degree.
- A degree distribution: `histogram` for node degrees or `col` for degree counts.
- Edge counts between groups: a `tile` heatmap.

Do not imitate a node-link diagram with `segment` + `point` or write a custom
graph layout; use the chosen graph library or a supported chart instead.

## Choose the target

1. Follow the user’s explicit framework choice. Otherwise inspect the target
   application’s package.json and imports. In a mixed monorepo, choose the
   application before generating component code.
2. For a sandbox or an unspecified framework, author PortableSpec JSON or use
   the TypeScript builder; run the CLI before shipping the chart.
3. For React, read [React](references/react.md). For Svelte, read
   [Svelte](references/svelte.md). Keep framework callbacks and host-only
   interactions in that adapter; PortableSpec holds the portable grammar.
4. In every agent sandbox, install `@ggts-sh/cli` and `@ggts-sh/skill`
   at matching local versions and keep the lockfile. Expose
   the installed skill to the agent, refreshing any copied skill on upgrades.
   Run `ggts check chart.json`, apply relevant diagnostics, then render at the
   intended final width and height with
   `ggts render chart.json --width W --height H > chart.svg` and inspect that
   SVG. Re-render and visually inspect after every width, layout, or theme
   change, including responsive reflow: label wrapping, rotation, thinning,
   temporal ticks, and legend placement are width-dependent. Apply the ≤480px
   viewport and <320px panel rules at that final size. Headless SVG cannot
   validate tooltip content; hover and pin in a browser. A local npm install
   exposes these commands through `npm exec -- ggts`.

## Registration (call these)

The `@ggts-sh/core` barrel is side-effect-free. Call `registerAll()` once
at startup for every agent-authored JSON, builder, `layers`, or `<GGPlot spec>`
path. It installs the full grammar; both `ggts render` and `ggts check` do
this for you. Missing opt-ins throw `not registered in this build` and name
the required registration. `registerBasic()` alone is insufficient for
specialty stats and Temporal.

Framework geom children self-register their own geom and default stat;
stat overrides still need the matching family. Spec-driven temporal options
need `installTemporal()` or `registerAll()` because there is no Temporal child.
Use the full default for agents. If the user requests a lean bundle, read the
[registration reference](references/registration.md) for the exact family,
color, theme, lean host entry, and headless entry-point rules before selecting
imports.

## Mental model

**Everything that composes a plot is a layer in component composition.** Marks _and_ the
seven grammar families (scale, theme, coord, facet, labs, guides, legend)
register with the nearest `<GGPlot>`. Never call
Scale/Theme/Guide/Labs/Coord/Facet/Legend “non-layers.”

Two serializations of the same grammar:

```text fragment
# React / Svelte composition
plot children = mark layers + grammar layers
  mark    = Geom*  → Layer.kind "mark"
  grammar = Scale* | Theme* | Coord* | Facet* | Labs | Guide* | Legend
            → Layer.kind "scale"|"theme"|"coord"|"facet"|"labs"|"guides"|"legend"

# PortableSpec JSON (agent / headless wire format)
spec = data + aes + layers[]          # layers[] = MARKS ONLY
       + scales? coord? facet? labs? theme? guides? legend?
one mark layer = { geom, stat?, position?, positionParams?, aes?, params?, render?, data? }
```

PortableSpec puts grammar pieces in top-level keys because that is how the
JSON schema folds them — **not** because they are outside the layer model.
“Non-mark layer” / “grammar layer” is correct; “non-layer grammar component”
is wrong and must never appear in issues, docs, or comments.

- **data**: `{"values": [rows]}`, `{"columns": {name: [...]}}`, or
  `{"name": "dataset"}` (resolved from `spec.datasets` or runtime data).
- **labs**: title, subtitle, caption, and per-aesthetic axis/legend titles.
  A title names what the chart shows (measure and scope) rather than narrating
  conclusions or selling numbers. An optional subtitle adds brief contextual
  scope (population, period, or units), not a list of caveats. Use a caption
  only for a source credit or required legal note; omit it otherwise. Never
  use a caption for commentary, chart narration, caveats, or notes from the
  build process.
- **mark `layers[]`** draw in order — later marks on top (z-order).
- Geom defaults: bar → count+stack, histogram → bin+stack, col/area →
  identity+stack, boxplot → boxplot+dodge, violin → ydensity+dodge,
  jitter → point+jitter, freqpoly → bin, smooth → smooth, count → sum,
  density → density, hex → bin_hex, everything else identity+identity.

## Aes: JSON specs vs component props

The one rule that differs between the two skins:

| Surface                                     | `x: "displ"` bare string              | canonical                |
| ------------------------------------------- | ------------------------------------- | ------------------------ |
| JSON `PortableSpec` (incl. `spec` prop)     | INVALID                               | `{"field": "displ"}`     |
| React / Svelte `aes` prop (plot or `Geom*`) | valid shorthand, expands to `{field}` | same object form also OK |

Canonical channel forms: `{"field": "col"}` maps a column, `{"value": "red"}`
is a constant, `{"stat": "count"}` reads a stat output, `null` unsets an
inherited channel. Layer aes merges over plot aes per channel.
Channels (25): x, y, color, fill, size, linewidth, alpha, shape, linetype,
group, label, weight, ymin, ymax, xmin, xmax, xend, yend, width, height, z,
map_id, angle, radius, sample. Mapped size/linewidth/alpha/shape/linetype work
only on the geoms in `STYLE_AESTHETIC_GEOMS`.

## The validation contract (use it!)

`validate(spec)` = schema shape. `validate(spec, { profile })` adds data-aware
checks against a `DataProfile` —
`{"fields": [{"name": "displ", "type": "quantitative"}], "rowCount": 234}`
(types: quantitative | temporal | ordinal | nominal). Every error is:

```json fragment
{
  "code": "unknown-field",
  "path": "/layers/0/aes/x",
  "message": "Unknown field \"dsipl\" (available: displ, hwy). Did you mean \"displ\"?",
  "allowed": ["displ", "hwy"],
  "fix": {
    "description": "Map \"x\" to \"displ\".",
    "example": { "field": "displ" }
  }
}
```

**Errors include `fix.example` — apply it at `path` and re-validate.**
`validate(spec, { lint: true })` additionally returns advisories for
valid-but-questionable specs (line over unordered categories, >10 discrete or

> 8 manual colors, ordinal color combined with continuous alpha, stacked
> negative areas, discrete×discrete scatter, transform-domain mixed-sign data,
> fractional calendar years, sparse temporal prefixes, node-link segment + point
> layouts, areas or lines over period totals, missing chart/axis titles, bar-end
> label anchor offsets, suppressed mapped guides, Unicode shapes in legend
> labels, and unmerged parallel guides); `lintSpec(spec)` is the standalone
> equivalent. Advisories never block; fix them when they match intent.
> `normalize(input)` canonicalizes authoring sugar into a `PortableSpec`;
> `isPortable`/`toPortable` check and strip runtime-only fields. CLIs:
> `ggts render spec.json > out.svg` (from `@ggts-sh/cli`; JSON-line diagnostics
> on stderr — exit 3 means validation errors, exit 0 with stderr output means
> quality warnings worth fixing) and `ggts-codemod [--write] src` (ships with
> `@ggts-sh/svelte`).

**CLI coverage for interaction:** the CLI always covers PortableSpec validation,
pipeline warnings/advisories, scale diagnostics (`source: "scale"`), and
spec-lint (`source: "spec-lint"`). Host inspect **mode** is not a PortableSpec
field — without intent the agent loop never sees inspect×geom band-guide codes
such as `INTERACTION_INSPECT_X_ON_COL` or `INTERACTION_INSPECT_AXIS_ON_VIOLIN`.
When the host will enable inspect, declare it:

```sh fragment
ggts render --inspect xy spec.json > out.svg
# stderr: kind advisory|warning, source "interaction", bar/col & violin/boxplot guide codes
```

Modes match the host enum (`auto|exact|x|y|xy`). This path covers the pure
bar/col and violin/boxplot axis-guide collectors (same codes as host for that
slice). Explicit `crosshair` overrides, discrete-axis interval geoms,
high-cardinality discrete domains, and runtime key/lineage/wiring diagnostics
still require a mounted host's `ondiagnostic`.

## Interactions (host props / children, not PortableSpec fields)

Opt-in host capabilities: `<Inspect />` for tooltips, crosshairs, and axis
readouts (`crosshair="x"|"y"|"xy"|"none"` chooses guides independently of
`mode`; `tooltip={false}` keeps crosshair guides and axis readouts with no
tooltip card); `select` / `zoom` on `<GGPlot>`; legend emphasis and
data-changing filter via `<GuideLegend channel="color" focus />` / `filter` or
`<GuideColorsteps channel="fill" focus />` / `filter` (per aesthetic; host-only,
not in guide helpers / PortableSpec); async client `exportSvg()` and `exportPng()`
instance/ref methods on `<GGPlot>` (load `@ggts-sh/core/export` on demand). GGPlot renders no built-in tool rail:
direct gestures compose, and conflicting drag gestures bind `tool` from
external UI. Row identity for selection, legend focus, and linked views
**defaults** to an `id` column when present, else the row index (order-stable
only) — ordinary charts omit custom identity. Override with
`identity` on `<Inspect>`, object-form `select`, or `createPlotInteraction`
when a non-`id` durable field or accessor is needed (for example
`<Inspect identity="year" />`). Plot-level `key` is deprecated since 0.21. Link plots by sharing one
`createPlotInteraction()` controller and matching `interactionScope` channels;
observe everything through `oninteraction` or per-capability handlers.

**Inspect mode and hit hygiene:** prefer `mode="auto"` when library auto matches
the mark; pin `mode="exact"` (or leave auto) on violin, boxplot, and discrete-axis
error bars — never freescrolling `x`/`y`/`xy` (nor an explicit `crosshair`
override) on those band geoms; use `x`/`y`/`xy` only for continuous shared-axis
or free 2d hits; set `inspect={false}` on decorative layers in multi-layer
stories. The CLI SVG loop cannot validate host inspect mode — hover/pin in a
browser after edits. Read [references/interactions.md](references/interactions.md)
(Choosing inspect mode, Multi-layer hit hygiene) before enabling Inspect or
writing interactive or linked-view code.

## Pointers

- JSON Schema (constrained decoding): `packages/spec/schema/v1.json` in the
  repo, `/schema/v1.json` on the docs site, or
  `import schema from "@ggts-sh/spec/schema/v1.json"`.
- Docs site for models: `/llms-full.txt` has this skill, every diagnostic, and
  every example with its spec JSON and Svelte source. `/llms.txt` lists the
  guides, and each guide has a Markdown copy at `/guide/<slug>.md`.
- Errors, warnings, and hints: `/guide/errors`; editions of the defaults:
  `/reference/schema#editions` (specs are stamped with the
  current appearance edition, currently 4). Edits for a new version, newest
  first: `/guide/changelog`, with the notes for 0.x in `/guide/upgrading`.
- References in this skill — read the one that matches the task:
  [geoms-and-stats.md](references/geoms-and-stats.md) (all 49 geoms, 28 stats,
  7 positions incl. `repel`, text halos, declarative rule labels, annotations),
  [scales-and-palettes.md](references/scales-and-palettes.md) (scale options,
  palettes, temporal),
  [themes.md](references/themes.md) (edition-4 web-native default vs
  print-parity themes, all 33 product names, shells, `yTitlePosition` / heading
  alignment / role overrides),
  [composition-surfaces.md](references/composition-surfaces.md) (coords,
  facets, multi-chart layout, guides, labs, merge semantics),
  [interactions.md](references/interactions.md) (tooltips, crosshair readouts,
  colorsteps/legend focus & filter, selection, linking, exports),
  [recipes.md](references/recipes.md) (long-tail chart recipes).
  Registration calls live in the [registration reference](references/registration.md).

- [Grammar and recipes](references/grammar.md): choose charts, scales, and themes;
  the same recipes work in every adapter.
