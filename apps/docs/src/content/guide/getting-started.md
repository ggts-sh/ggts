# Getting started

:::switch Target

## React

```install complete
@ggts-sh/react @ggts-sh/core
```

```tsx complete
{{reactQuickstart}}
```

ggts supports React DOM `{{reactRange}}`. Next.js App Router components require `"use client"` on
line 1.

`data` takes an array of objects, and `aes` maps column names to channels (`x`, `y`, `color`,
`size`). [Geoms](/reference/geoms) (mark layers) and grammar layers (scales, facets, coords, guides,
labs, and themes) render as children of `<GGPlot>`.

Charts fill container width and default to `400 px` height. [Production](/guide/production) covers
fixed sizes, server rendering, and export.

:::chart penguins

## Svelte

```install complete
@ggts-sh/svelte @ggts-sh/core
```

```svelte complete
{{svelteQuickstart}}
```

ggts supports Svelte `{{svelteRange}}`.

`data` takes an array of objects, and `aes` maps column names to channels (`x`, `y`, `color`,
`size`). [Geoms](/reference/geoms) (mark layers) and grammar layers (scales, facets, coords, guides,
labs, and themes) render as children of `<GGPlot>`.

Charts fill container width and default to `400 px` height. [Production](/guide/production) covers
fixed sizes, server rendering, and export.

:::chart penguins

## TypeScript headless

```install complete
@ggts-sh/core @ggts-sh/spec
```

```ts complete
{{typescriptQuickstart}}
```

```sh complete
bun chart.ts > chart.svg
```

The script runs without a browser or DOM. Node.js 22.18 and later run the file with
`node chart.ts > chart.svg`.

`gg(data, aes(...))` takes an array of objects and maps column names to channels (`x`, `y`, `color`,
`size`). Chain [geoms](/reference/geoms) (mark layers such as `.geomPoint()`) and grammar layers
(such as `.labs()`). `renderToSVGString(spec, { width, height })` takes explicit pixel dimensions.
[Production](/guide/production) covers server rendering and export.

:::chart penguins

## Agent sandbox

```install complete
--dev @ggts-sh/cli @ggts-sh/skill
```

```prompt fragment
{{sandboxPrompt}}
```

Without Bun, replace `bunx` with `npx`. The agent writes a `PortableSpec` JSON file, `ggts check`
returns errors with fixes on stderr, and `ggts render` writes SVG to stdout.
[Agent sandboxes](/guide/agents) covers container setup and exit codes.

### Check a spec

In `PortableSpec` JSON, `layers[]` holds mark layers; scales, theme, coord, facet, labs, guides,
and legend sit in sibling top-level keys. `@ggts-sh/spec`, `@ggts-sh/react`, and `@ggts-sh/svelte`
export `validate()`, which checks a spec against the [schema](/schema/v1.json) and returns a code,
path, and fix for each error.

```ts fragment
import { validate } from "@ggts-sh/spec";

const result = validate(spec);
if (!result.ok) {
  for (const { code, path, fix } of result.errors) {
    console.error(code, path, fix);
  }
}
```

[Diagnostics](/guide/errors) lists each code.

:::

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
