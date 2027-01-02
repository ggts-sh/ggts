# Production

## Responsive sizing

A chart fills its container width at 400 px height. `height` sets another height, and `width` sets a
fixed width. On container resize, ggts lays out the prepared plot run again without re-binding data,
re-computing stats, or re-training scales.

A chart in a zero-width container, such as a hidden tab, waits until the container has width.

On the server, charts render at 832 px wide by 400 px high. In the browser, width matches the container
while height stays fixed to prevent layout shift.

## Rendering

ggts draws layers as SVG, switching to canvas when a layer exceeds 2,000 marks. The hint
`canvas-auto` reports the switch in `model.advisories`. Axes, legends, and labels remain SVG, with the same inspection and selection behavior.

`render` overrides the backend per layer.

```tsx fragment
<GeomPoint render="canvas" />
```

Canvas layers expose no per-mark DOM elements. `a11y="force-svg"` on `GGPlot` keeps every layer SVG.

## Bundle size

`@ggts-sh/react` and `@ggts-sh/svelte` register basic layers, stats, facets, and color and style
scales on import. To ship only the parts a chart uses, import from the `lean` entry and call each
registrar.

:::code

```tsx fragment
import {
  GeomPoint,
  GGPlot,
  registerBasicPoints,
  registerDefaultOrdinalColor,
} from "@ggts-sh/react/lean";

registerBasicPoints();
registerDefaultOrdinalColor();

export const chart = (
  <GGPlot data={cars} aes={{ x: "weight", y: "economy", color: "vehicleClass" }}>
    <GeomPoint />
  </GGPlot>
);
```

```svelte fragment
<script lang="ts">
  import {
    GeomPoint,
    GGPlot,
    registerBasicPoints,
    registerDefaultOrdinalColor,
  } from "@ggts-sh/svelte/lean";

  registerBasicPoints();
  registerDefaultOrdinalColor();
</script>

<GGPlot data={cars} aes={{ x: "weight", y: "economy", color: "vehicleClass" }}>
  <GeomPoint />
</GGPlot>
```

:::

Missing registrations throw an error naming the function to call. Importing `@ggts-sh/react` or
`@ggts-sh/svelte` anywhere in the application registers all basic parts. `registerAll()` registers
every layer, stat, and scale.

### Static charts

`GGPlotStatic` renders the same chart as `GGPlot` without interaction code. It accepts identical
data, layers, and spec props.

```tsx fragment
<GGPlotStatic data={cars} aes={{ x: "weight", y: "economy" }}>
  <GeomPoint />
</GGPlotStatic>
```

### Error text in production

Vite, webpack, and Rspack select the smaller production build of `@ggts-sh/core`. Coded render errors
and warnings longer than the link replace their text with a link and values.

```text fragment
https://ggts.sh/guide/errors#invalid-aesthetic-constant size
```

`code` and `path` remain unchanged. Uncoded errors, hints, registration errors, spec validation
errors, and the CLI retain complete text. Build with `NODE_ENV=development vite build` for complete
text in a bundle.

## Server and export

React and Svelte render HTML on the server. Without a framework, `renderToSVGString` returns an SVG
string.

```ts fragment
import { registerAll, renderToSVGString } from "@ggts-sh/core";

registerAll();

const svg = renderToSVGString(spec, { width: 640, height: 400 });
```

The CLI writes the same SVG from a JSON spec.

```install complete
--dev @ggts-sh/cli
```

```sh complete
bunx ggts check spec.json
bunx ggts render spec.json > chart.svg
```

`ggts` writes errors and warnings to stderr as JSON. See the [CLI reference](/reference/cli).

In the browser, component instances expose async `exportSvg()` and `exportPng()` methods returning
SVG text and a PNG `Blob`.

:::code

```tsx fragment
import { GeomPoint, GGPlot, type GGPlotHandle } from "@ggts-sh/react";
import { useRef } from "react";

export function ChartWithDownload() {
  const chart = useRef<GGPlotHandle>(null);

  async function download() {
    if (chart.current === null) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await chart.current.exportPng());
    link.download = "chart.png";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <>
      <GGPlot ref={chart} data={cars} aes={{ x: "weight", y: "economy" }}>
        <GeomPoint />
      </GGPlot>
      <button onClick={download}>Download PNG</button>
    </>
  );
}
```

```svelte fragment
<script lang="ts">
  import { GeomPoint, GGPlot } from "@ggts-sh/svelte";

  let chart: ReturnType<typeof GGPlot>;

  async function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await chart.exportPng());
    link.download = "chart.png";
    link.click();
    URL.revokeObjectURL(link.href);
  }
</script>

<GGPlot bind:this={chart} data={cars} aes={{ x: "weight", y: "economy" }}>
  <GeomPoint />
</GGPlot>
<button onclick={download}>Download PNG</button>
```

:::

Both methods accept `width` and `height`. PNG output defaults to 2 pixels per chart unit; `scale`
overrides that factor.

## Compatibility {#defaults-editions}

Install matching versions of every `@ggts-sh` package. A spec carrying `edition` keeps its default
theme and colors across upgrades. See [editions](/reference/schema#editions).

CI installs packed packages in a new project and runs typecheck, client build, server render, and CLI
checks on these versions.

| Platform         | Versions                                                                       |
| ---------------- | ------------------------------------------------------------------------------ |
| Node.js          | `{{nodeRange}}`, tested with {{nodeTested}} and each night with {{nodeCanary}} |
| React DOM        | `{{reactRange}}`, tested with {{reactMinimum}} and {{reactCurrent}}            |
| Svelte           | `{{svelteRange}}`, tested with {{svelteMinimum}} and {{svelteCurrent}}         |
| Package managers | Bun {{bunVersion}}, pnpm {{pnpmVersion}}, npm {{npmVersion}}                   |
| Systems          | Ubuntu and Windows, and macOS each night                                       |

Component tests run in Chromium, Firefox, and WebKit in Playwright {{playwrightVersion}}, listed in
[support-matrix.json](https://github.com/ggts-sh/ggts/blob/main/support-matrix.json).
