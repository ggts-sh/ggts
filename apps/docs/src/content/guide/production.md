# Production

## Responsive sizing

A chart fills the width of its container and is 400 px high. `height` sets another height, and `width`
sets a fixed width. When the container changes its width, ggts lays out the prepared plot run again. It
does not read the data, compute the stats, or train the scales a second time.

A chart in a container without a width, such as a closed tab, waits until the container has one. See
[troubleshooting](/guide/errors#quickstart-troubleshooting).

On the server, a chart is 832 px wide and 400 px high. In the browser, it takes the width of its
container. Its height stays the same, so the page does not jump.

## Rendering

ggts draws each layer as SVG, or as canvas if the layer has more than 2,000 marks. The advisory
`canvas-auto` reports the change. Axes, legends, and labels are SVG in both cases, and inspection and
selection work the same.

`render` sets the choice for one layer:

```svelte fragment
<GeomPoint render="canvas" />
```

A canvas has no element for each mark. `a11y="force-svg"` on `GGPlot` keeps every layer as SVG.

## Bundle size

`@ggts-sh/react` and `@ggts-sh/svelte` register the basic layers, stats, facets, and color and style
scales when you import them. To ship only what your charts use, import from the `lean` entry and
register each part:

:::code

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

:::

If a chart needs a part that is not registered, the error names the function to call. One import from
`@ggts-sh/react` or `@ggts-sh/svelte` in the application registers all the basic parts again.
`registerAll()` registers every layer, stat, and scale.

### Static charts

`GGPlotStatic` draws the same chart as `GGPlot` without the code for interactions. It takes the same
data, layers, and spec.

```svelte fragment
<GGPlotStatic data={cars} aes={{ x: "weight", y: "economy" }}>
  <GeomPoint />
</GGPlotStatic>
```

### Error text in production

Vite and webpack load a smaller build of `@ggts-sh/core` in production. The errors and warnings of
a render hold a link and the values, not the full text:

```text fragment
https://ggts.sh/guide/errors#invalid-aesthetic-constant size
```

`code` and `path` stay the same. Registration errors, spec validation errors, and the CLI keep the full
text. For the full text in a bundle, build with
`NODE_ENV=development vite build`.

## Server and export

React and Svelte render the chart to HTML on the server. Without a framework, `renderToSVGString`
returns an SVG:

```ts fragment
import { registerAll, renderToSVGString } from "@ggts-sh/core";

registerAll();

const svg = renderToSVGString(spec, { width: 640, height: 400 });
```

The CLI writes the same SVG from a JSON spec:

```sh complete
bun add --dev @ggts-sh/cli
bunx ggts check spec.json
bunx ggts render spec.json > chart.svg
```

Errors and warnings go to stderr as JSON. See the [CLI reference](/reference/cli).

In the browser, the component instance has two async methods. `exportSvg()` returns the SVG text, and
`exportPng()` returns a PNG `Blob`:

:::code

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

:::

Both methods take `width` and `height`. A PNG has two pixels for each unit of the chart, and `scale` sets
another number.

## Defaults editions

The edition of a spec selects the default theme, the default palette, and the default ramp. ggts writes
`edition: {{edition}}` into a spec that has none. A later release can add an edition with other
defaults, and a saved spec keeps its look.

`theme`, `scales.*.scheme`, and `scales.*.range` replace the defaults of the edition. If the installed
version does not know an edition, it uses its latest defaults and gives the warning `unknown-edition`.

## Compatibility

CI installs the packages in a new project, then runs the typecheck, the client build, the server render,
and the CLI with these versions:

| Platform         | Versions                                                                       |
| ---------------- | ------------------------------------------------------------------------------ |
| Node.js          | `{{nodeRange}}`, tested with {{nodeTested}} and each night with {{nodeCanary}} |
| React DOM        | `{{reactRange}}`, tested with {{reactMinimum}} and {{reactCurrent}}            |
| Svelte           | `{{svelteRange}}`, tested with {{svelteMinimum}} and {{svelteCurrent}}         |
| Package managers | Bun {{bunVersion}}, pnpm {{pnpmVersion}}, npm {{npmVersion}}                   |
| Systems          | Ubuntu and Windows, and macOS each night                                       |

The component tests run in Chromium, Firefox, and WebKit of Playwright {{playwrightVersion}}. The versions
come from
[support-matrix.json](https://github.com/ggts-sh/ggts/blob/main/support-matrix.json).
