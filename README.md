# ggts

ggts is a fast agent-native implementation of the grammar of graphics in TypeScript, inspired by ggplot2.

[Docs](https://ggts.sh/docs) · [Gallery](https://ggts.sh/examples) · [Themes](https://ggts.sh/themes) · [Palettes](https://ggts.sh/palettes) · [Reference](https://ggts.sh/reference) · [Coming from ggplot2](https://ggts.sh/guide/coming-from-ggplot2) · [Agent sandboxes](https://ggts.sh/guide/agents) · [llms.txt](https://ggts.sh/llms.txt) · [Changelog](https://ggts.sh/guide/changelog)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/kyoto-sakura-dark.svg">
  <img alt="Kyoto cherry-blossom full-bloom date, 812 to 2026, 30-year rolling median" src="docs/assets/kyoto-sakura-light.svg" width="720">
</picture>

## Benchmarks

[Method and full results](benchmarks/competitive).

<!-- framework-benchmark-charts:start -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/docs/static/benchmarks/bench-core-svg-grid-dark-site.svg">
  <img alt="SVG chart benchmarks. Median time including paint. Lower is better. 10,000-point scatter · First render. ggts 45.6 ms, Unovis 115.7 ms, LayerCake 119.8 ms, TanStack 161.9 ms. 1,000-point scatter · First render. ggts 6.7 ms, LayerCake 12.3 ms, TanStack 17.3 ms, Unovis 18.1 ms. 10,000-point scatter · Data update. ggts 33.4 ms, LayerCake 72.7 ms, TanStack 97.9 ms, Unovis 110.2 ms. 30,000-point line · Data update. ggts 11.7 ms, LayerCake 17.1 ms, Unovis 37.4 ms, TanStack 43.7 ms." src="apps/docs/static/benchmarks/bench-core-svg-grid.svg" width="720">
</picture>

<!-- framework-benchmark-charts:end -->

## Quickstart

```sh
bun add @ggts-sh/react @ggts-sh/core
# npm install @ggts-sh/react @ggts-sh/core
# pnpm add @ggts-sh/react @ggts-sh/core
```

```tsx
import { GeomPoint, GGPlot, Labs } from "@ggts-sh/react";
import { palmerPenguins } from "@ggts-sh/core/data";

export default function PenguinChart() {
  return (
    <GGPlot
      data={palmerPenguins}
      aes={{ x: "flipperLengthMm", y: "bodyMassG", color: "species" }}
    >
      <GeomPoint />
      <Labs x="Flipper length (mm)" y="Body mass (g)" color="Species" />
    </GGPlot>
  );
}
```

Requires Node.js 22+ (with `react`/`react-dom` for React DOM 18.2 or 19, or Svelte 5.33.1+ for Svelte). Lean entries (`@ggts-sh/react/lean`, `@ggts-sh/svelte/lean`) register selected families instead of the default set. Charts with inline data need `@ggts-sh/react` or `@ggts-sh/svelte` alone.

## Workflows

| Path                                          | Packages                                                                       | Authoring and validation                                                                                                                                                                               |
| --------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| App code (developers and local coding agents) | `@ggts-sh/react`, `@ggts-sh/svelte`, or `@ggts-sh/core` + `@ggts-sh/spec`      | Compose `<GGPlot>` mark layers and grammar layers, or call `gg()` builders and `renderToSVGString()`.                                                                                                  |
| Sandboxed agent (`PortableSpec` JSON)         | `@ggts-sh/cli`, `@ggts-sh/skill` (plus `@ggts-sh/spec` / adapter in host apps) | Emit `PortableSpec` JSON (`layers[]` holds mark layers), run `ggts check chart.json` / `validate()` and `ggts render chart.json > chart.svg`, or mount `<GGPlot spec={spec} />` after `registerAll()`. |

Agent endpoints: [llms.txt](https://ggts.sh/llms.txt) · [llms-full.txt](https://ggts.sh/llms-full.txt) · [schema/v1.json](https://ggts.sh/schema/v1.json) · [Agent sandboxes](https://ggts.sh/guide/agents).

## Why ggts?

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

| Package                                | Role                                                            | Version                                                                                                                       |
| -------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| [`@ggts-sh/spec`](packages/spec)       | `PortableSpec`, JSON Schema, `validate()`, `lintSpec()`, `gg()` | [![npm](https://img.shields.io/npm/v/%40ggts-sh%2Fspec?style=flat-square)](https://www.npmjs.com/package/@ggts-sh/spec)       |
| [`@ggts-sh/core`](packages/core)       | Pipeline, headless SVG, canvas, hit testing, bundled datasets   | [![npm](https://img.shields.io/npm/v/%40ggts-sh%2Fcore?style=flat-square)](https://www.npmjs.com/package/@ggts-sh/core)       |
| [`@ggts-sh/compose`](packages/compose) | Shared grammar layer assembly                                   | [![npm](https://img.shields.io/npm/v/%40ggts-sh%2Fcompose?style=flat-square)](https://www.npmjs.com/package/@ggts-sh/compose) |
| [`@ggts-sh/react`](packages/react)     | React DOM 18.2 and 19 components                                | [![npm](https://img.shields.io/npm/v/%40ggts-sh%2Freact?style=flat-square)](https://www.npmjs.com/package/@ggts-sh/react)     |
| [`@ggts-sh/svelte`](packages/svelte)   | Svelte 5 components                                             | [![npm](https://img.shields.io/npm/v/%40ggts-sh%2Fsvelte?style=flat-square)](https://www.npmjs.com/package/@ggts-sh/svelte)   |
| [`@ggts-sh/cli`](packages/cli)         | `ggts check` and `ggts render`                                  | [![npm](https://img.shields.io/npm/v/%40ggts-sh%2Fcli?style=flat-square)](https://www.npmjs.com/package/@ggts-sh/cli)         |
| [`@ggts-sh/skill`](packages/skill)     | Versioned agent skill and references                            | [![npm](https://img.shields.io/npm/v/%40ggts-sh%2Fskill?style=flat-square)](https://www.npmjs.com/package/@ggts-sh/skill)     |

## When another library fits better

- **High-frequency real-time streaming lines:** uPlot redraws live telemetry faster than a grammar pipeline.
- **3D scenes, globes, and WebGL tiled maps:** deck.gl or echarts-gl target GPU rendering.
- **Force-directed node-link diagrams:** dedicated graph-layout libraries compute node and edge positions; ggts renders adjacency matrices (`tile`) and degree distributions (`histogram`).

[![CI](https://img.shields.io/github/actions/workflow/status/ggts-sh/ggts/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/ggts-sh/ggts/actions/workflows/ci.yml) [![codecov](https://codecov.io/gh/ggts-sh/ggts/branch/main/graph/badge.svg)](https://app.codecov.io/gh/ggts-sh/ggts) [![license](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

[Contributing](CONTRIBUTING.md) · [Production compatibility](https://ggts.sh/guide/production#compatibility) · [Changelog](https://ggts.sh/guide/changelog) · [MIT](LICENSE) © Liam O'Dea (loess attribution in [NOTICE](NOTICE)).
