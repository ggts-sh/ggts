# ggts

[![CI](https://img.shields.io/github/actions/workflow/status/ggts-sh/ggts/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/ggts-sh/ggts/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/%40ggts-sh%2Fsvelte?style=flat-square)](https://www.npmjs.com/package/@ggts-sh/svelte)
[![codecov](https://codecov.io/gh/ggts-sh/ggts/branch/main/graph/badge.svg)](https://app.codecov.io/gh/ggts-sh/ggts)
[![license](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

Write a chart in ggplot2's grammar. ggts validates its JSON spec with
structured errors and fix examples, renders SVG without a DOM, and mounts the
same chart in React and Svelte.

[Docs](https://ggts.sh/docs) · [Examples](https://ggts.sh/examples) ·
[Themes](https://ggts.sh/themes) ·
[Interactions](https://ggts.sh/reference/interactions) ·
[Agent setup](https://ggts.sh/guide/agents) ·
[Quickstarts](https://ggts.sh/guide/getting-started) ·
[Coming from ggplot2](https://ggts.sh/guide/coming-from-ggplot2)

## Benchmarks

[Method and full results](benchmarks/competitive).

<!-- framework-benchmark-charts:start -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/docs/static/benchmarks/bench-core-svg-grid-dark-site.svg">
  <img alt="SVG chart benchmarks. Median time including paint. Lower is better. 10,000-point scatter · First render. ggts 45.6 ms, Unovis 115.7 ms, LayerCake 119.8 ms, TanStack 161.9 ms. 1,000-point scatter · First render. ggts 6.7 ms, LayerCake 12.3 ms, TanStack 17.3 ms, Unovis 18.1 ms. 10,000-point scatter · Data update. ggts 33.4 ms, LayerCake 72.7 ms, TanStack 97.9 ms, Unovis 110.2 ms. 30,000-point line · Data update. ggts 11.7 ms, LayerCake 17.1 ms, Unovis 37.4 ms, TanStack 43.7 ms." src="apps/docs/static/benchmarks/bench-core-svg-grid.svg" width="720">
</picture>

<!-- framework-benchmark-charts:end -->

## Agent sandbox

```sh
npm install --save-dev --save-exact @ggts-sh/cli @ggts-sh/skill
```

Point your agent at `node_modules/@ggts-sh/skill/SKILL.md`, or copy the
package into the agent's skills directory and refresh that copy after each
upgrade. The skill documents one grammar and selects React or Svelte
references from the target app.

```json
{
  "data": {
    "values": [
      { "year": "2023", "sales": 12 },
      { "year": "2024", "sales": 18 },
      { "year": "2025", "sales": 25 }
    ]
  },
  "aes": { "x": { "field": "year" }, "y": { "field": "sales" } },
  "layers": [{ "geom": "col" }],
  "scales": { "x": { "type": "band" } },
  "labs": { "title": "Annual sales", "x": "Year", "y": "Sales" }
}
```

```sh
npm exec -- ggts check chart.json
npm exec -- ggts render chart.json > chart.svg
```

With that JSON saved as `chart.json`, `check` runs the pipeline with no SVG
output and `render` writes SVG to stdout. Both write JSON Lines diagnostics
to stderr; validation errors include `code`, `path`, `message`, and optional
`fix` examples. Exit codes: `0` checked or rendered (read stderr for warnings
and advisories), `1` render or pipeline failure, `2` bad input or flags, `3`
invalid spec. Neither command needs a browser or UI framework.

[Sandbox setup and repair loop](https://ggts.sh/guide/agents) ·
[Schema](https://ggts.sh/schema/v1.json) · [llms.txt](https://ggts.sh/llms.txt) ·
[llms-full.txt](https://ggts.sh/llms-full.txt)

## React and Svelte

```sh
npm install @ggts-sh/react   # React DOM 18.2 or 19
# or
npm install @ggts-sh/svelte  # Svelte 5.33.1+
```

Pass a `PortableSpec` to `GGPlot` after calling `registerAll()` at startup,
or compose `Geom*`, `Scale*`, `Facet*`, `Coord*`, `Theme*`, `Guide*`, and
`Labs` children.
[React and Svelte quickstarts](https://ggts.sh/guide/getting-started).

For a smaller bundle, import from `@ggts-sh/react/lean` or
`@ggts-sh/svelte/lean` and register only the geoms and scales your charts
use ([React](packages/react#smaller-bundles-the-lean-entry),
[Svelte](packages/svelte#smaller-bundles-the-lean-entry)).

Requires Node.js 22+; CI tests npm, pnpm, and Bun. Test interactive charts
in a browser for callbacks, keyboard navigation, and hydration.

## Why ggts?

- **Three authoring surfaces, one spec**: `PortableSpec` JSON, the typed
  `gg()` builder in `@ggts-sh/spec`, and React or Svelte `<GGPlot>` children
  normalize to one spec.
- **Schema validation with fixes**: `validate(spec)` checks a spec against
  the `PortableSpec` schema (`v1.json`) and returns
  `{ ok, spec?, errors?, advisories? }` (pass `{ profile }` for data-aware
  checks); each error reports `code`, `path`, `message`, and optional `fix`
  examples. `lintSpec()` flags chart-quality mistakes without blocking
  render.
- **Stats, dates, facets, themes**: Declarative stats (`smooth`, `bin`,
  `density`, `boxplot`, `summary`, `ecdf`, `sf`), automatic ISO date and
  quarter parsing, facets, coordinates, and built-in themes (`hrbr`,
  `minimal`, `dark`, `ggplot2`, `tufte`, `economist`) styled with `--gg-*`
  CSS custom properties.
- **Hybrid SVG and canvas**: Mark layers above `CANVAS_AUTO_THRESHOLD`
  (2,000 marks) switch to canvas while axes, legends, and accessible DOM stay
  SVG.
- **Host interactions**: Tooltips, crosshairs with axis readouts, point and
  interval selection, zoom, legend focus and filtering, linked multi-chart
  views, and client SVG or PNG export.

| Capability                   | ggts | TanStack | Unovis  | LayerCake |
| ---------------------------- | ---- | -------- | ------- | --------- |
| Headless SVG (no DOM)        | Yes  | Yes      | No      | Opt-in    |
| Portable JSON spec + schema  | Yes  | No       | No      | No        |
| CLI validator + renderer     | Yes  | No       | No      | No        |
| Agent skill                  | Yes  | Yes      | No      | No        |
| Automatic temporal detection | Yes  | No       | No      | No        |
| Built-in interactions        | Yes  | Yes      | Partial | No        |
| ggplot2 grammar              | Yes  | No       | No      | No        |
| Scale, axis & coord control  | Yes  | Yes      | Yes     | Via D3    |

## Packages

| Package                                | Role                                                                    |
| -------------------------------------- | ----------------------------------------------------------------------- |
| [`@ggts-sh/spec`](packages/spec)       | `PortableSpec`, JSON Schema, `validate()`, `lintSpec()`, `gg()`         |
| [`@ggts-sh/core`](packages/core)       | Pipeline, headless SVG, canvas, hit testing, bundled datasets (`/data`) |
| [`@ggts-sh/react`](packages/react)     | React DOM 18.2 and 19 components                                        |
| [`@ggts-sh/svelte`](packages/svelte)   | Svelte 5 components                                                     |
| [`@ggts-sh/compose`](packages/compose) | Shared grammar composition                                              |
| [`@ggts-sh/cli`](packages/cli)         | `ggts check` and `ggts render`                                          |
| [`@ggts-sh/skill`](packages/skill)     | Versioned agent skill and framework references                          |

## Release status and license

Pre-1.0; package manifests hold the current version. The
[Changelog](https://ggts.sh/guide/changelog) has the edits that each version
needs, including the move [from `ggsvelte`](https://ggts.sh/guide/upgrading#0-42-to-0-43).
The [Roadmap](https://ggts.sh/roadmap) lists the work after 1.0.
[Production](https://ggts.sh/guide/production#compatibility) lists the supported
runtimes.

Contributions: [CONTRIBUTING.md](CONTRIBUTING.md). License:
[MIT](LICENSE) © Liam O'Dea (loess attribution in [NOTICE](NOTICE)).
