# Getting started

:::switch Target

## React

```install complete
@ggts-sh/react @ggts-sh/core
```

Save the chart as `PenguinChart.tsx`.

```tsx complete
{{reactQuickstart}}
```

:::chart penguins

ggts supports React DOM `{{reactRange}}`. In a Next.js app, `"use client"` goes on the first line of
the file.

## Svelte

```install complete
@ggts-sh/svelte @ggts-sh/core
```

Save the chart as `src/routes/+page.svelte`.

```svelte complete
{{svelteQuickstart}}
```

:::chart penguins

ggts supports Svelte `{{svelteRange}}`.

## TypeScript headless

```install complete
@ggts-sh/core @ggts-sh/spec
```

Save the chart as `chart.ts`. It needs no browser and no framework.

```ts complete
{{typescriptQuickstart}}
```

```sh complete
bun chart.ts > chart.svg
```

Node.js 22.18 and later can run the file too: `node chart.ts > chart.svg`.

:::chart penguins

## Agent sandbox

```install complete
--dev @ggts-sh/cli @ggts-sh/skill
```

```prompt fragment
{{sandboxPrompt}}
```

Without Bun, use `npx` in place of `bunx`. The agent writes a spec, `ggts check` returns each error
with a fix, and `ggts render` writes the SVG.
[Agent sandboxes](/guide/agents) covers the setup and the exit codes.

:::

## Your data

`data` takes an array of objects, and `aes` names the column for each channel: `x`, `y`, `color`,
`size`. [Geoms](/reference/geoms), scales, facets, and themes are children of `<GGPlot>`.

A chart fills the width of its container and is 400px high. [Production](/guide/production) covers
fixed sizes, server rendering, and export.

## Check a spec

`<GGPlot>` children and `gg()` build a `PortableSpec`: JSON without functions. The CLI and the
renderers read the same JSON. `@ggts-sh/react`, `@ggts-sh/svelte`, and `@ggts-sh/spec` export
`validate()`. It checks a spec against the [schema](/schema/v1.json) and
returns a code, a path, and a fix for each error.

```ts fragment
import { validate } from "@ggts-sh/spec";

const result = validate(spec);
if (!result.ok) {
  for (const { code, path, fix } of result.errors) {
    console.error(code, path, fix);
  }
}
```

[Diagnostics](/guide/errors) lists every code.

## Bundled data

`@ggts-sh/core/data` exports seven datasets. Each has a citation, such as `MPG_CITATION`.

| Dataset          | Rows  | Contents                                                                     |
| ---------------- | ----- | ---------------------------------------------------------------------------- |
| `palmerPenguins` | 333   | Size, sex, species, and island of penguins in Antarctica                     |
| `mpg`            | 234   | Fuel economy of 38 car models, 1999 and 2008                                 |
| `kyotoSakura`    | 838   | Date of full cherry bloom in Kyoto, 812 to 2026 ([JSON](/kyoto-sakura.json)) |
| `beerProduction` | 36    | US beer production by package type, 2008 to 2019                             |
| `chocolateBars`  | 2,530 | Rating, cocoa percent, and bean origin of chocolate bars                     |
| `coffeeRatings`  | 1,338 | Cupping scores, origin, and processing of coffee lots                        |
| `fastfoodMenu`   | 515   | Calories, fat, protein, and sodium of fast-food dishes                       |
