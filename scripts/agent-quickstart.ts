import type { PortableSpec } from "@ggts-sh/spec";
import cliPackage from "../packages/cli/package.json";

/** One runnable chart shared by sandbox and framework onboarding. */
export const SANDBOX_SPEC: PortableSpec = {
  data: {
    values: [
      { year: "2023", sales: 12 },
      { year: "2024", sales: 18 },
      { year: "2025", sales: 25 },
    ],
  },
  aes: { x: { field: "year" }, y: { field: "sales" } },
  layers: [{ geom: "col" }],
  scales: { x: { type: "band" } },
  labs: { title: "Annual sales", x: "Year", y: "Sales" },
};

export const SANDBOX_SPEC_JSON = JSON.stringify(SANDBOX_SPEC, null, 2);
/** The packages of an `install` fence. */
export const SANDBOX_PACKAGES = `--dev --exact @ggts-sh/cli@${cliPackage.version} @ggts-sh/skill@${cliPackage.version}`;
export const SANDBOX_COMMANDS = `bunx ggts check chart.json
bunx ggts render chart.json > chart.svg`;

export const SANDBOX_PROMPT = `Read node_modules/@ggts-sh/skill/SKILL.md. The PortableSpec schema is https://ggts.sh/schema/v1.json. Make a column chart of annual sales:
2023: 12, 2024: 18, 2025: 25. Save the complete PortableSpec to chart.json.
Run bunx ggts check chart.json, read its diagnostics, and fix any errors.
Render chart.svg with bunx ggts render chart.json > chart.svg and inspect the chart.`;

/** For an agent in a project that does not have ggts. */
export const PROJECT_PROMPT = `Add ggts to this project. ggts draws charts from a JSON spec, with ggplot2's grammar of graphics.
Install the CLI and the skill: bun add --dev @ggts-sh/cli @ggts-sh/skill
Read node_modules/@ggts-sh/skill/SKILL.md. The PortableSpec schema is https://ggts.sh/schema/v1.json.
Ask me which data to chart. Save the PortableSpec to chart.json.
Run bunx ggts check chart.json, read its diagnostics, and fix any errors.
Render chart.svg with bunx ggts render chart.json > chart.svg and inspect the chart.`;

/** Getting Started shows one chart in three targets. */
export const REACT_QUICKSTART_SOURCE = `import { GeomPoint, GGPlot, Labs } from "@ggts-sh/react";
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
}`;

export const SVELTE_QUICKSTART_SOURCE = `<script lang="ts">
  import { GeomPoint, GGPlot, Labs } from "@ggts-sh/svelte";
  import { palmerPenguins } from "@ggts-sh/core/data";
</script>

<GGPlot
  data={palmerPenguins}
  aes={{ x: "flipperLengthMm", y: "bodyMassG", color: "species" }}
>
  <GeomPoint />
  <Labs x="Flipper length (mm)" y="Body mass (g)" color="Species" />
</GGPlot>`;

/** The worked example of the ggplot2 guide. The guide holds its R, React, and TypeScript code. */
export const FUEL_ECONOMY_SVELTE_SOURCE = `<script lang="ts">
  import {
    FacetWrap,
    GeomPoint,
    GeomSmooth,
    GGPlot,
    Labs,
    ScaleColorBrewer,
    ThemeMinimal,
  } from "@ggts-sh/svelte";
  import { mpg } from "@ggts-sh/core/data";
</script>

<GGPlot data={mpg} aes={{ x: "displ", y: "hwy" }}>
  <GeomPoint aes={{ color: "drv" }} alpha={0.6} />
  <GeomSmooth method="loess" aes={{ color: { value: "#333333" } }} />
  <FacetWrap field="year" />
  <ScaleColorBrewer palette="Dark2" domain={["4", "f", "r"]} />
  <ThemeMinimal />
  <Labs
    title="Highway fuel economy by engine size"
    x="Engine size (litres)"
    y="Miles per gallon"
    color="Drive"
  />
</GGPlot>`;

/** Pair this complete host with the gallery's complete Spec JSON as chart.json. */
export const REACT_SPEC_HOST_SOURCE = `"use client";

import { GGPlot, registerAll, normalize } from "@ggts-sh/react";
import input from "./chart.json";

registerAll();
const spec = normalize(input);

export default function Chart() {
  return <GGPlot spec={spec} />;
}`;

/** A complete program without a framework. It writes the SVG to stdout. */
export const TYPESCRIPT_QUICKSTART_SOURCE = `import { registerAll, renderToSVGString } from "@ggts-sh/core";
import { palmerPenguins } from "@ggts-sh/core/data";
import { aes, gg } from "@ggts-sh/spec";

registerAll();
const spec = gg(
  palmerPenguins,
  aes({ x: "flipperLengthMm", y: "bodyMassG", color: "species" }),
)
  .geomPoint()
  .labs({ x: "Flipper length (mm)", y: "Body mass (g)", color: "Species" })
  .spec();

console.log(renderToSVGString(spec, { width: 640, height: 400 }));`;
