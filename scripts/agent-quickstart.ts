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
export const SANDBOX_INSTALL = `npm install --save-dev --save-exact @ggts-sh/cli@${cliPackage.version} @ggts-sh/skill@${cliPackage.version}`;
export const SANDBOX_COMMANDS = `npm exec -- ggts check chart.json
npm exec -- ggts render chart.json > chart.svg`;

export const SANDBOX_PROMPT = `Read node_modules/@ggts-sh/skill/SKILL.md. The PortableSpec schema is https://ggts.sh/schema/v1.json. Make a column chart of annual sales:
2023: 12, 2024: 18, 2025: 25. Save the complete PortableSpec to chart.json.
Run npm exec -- ggts check chart.json, read its diagnostics, and fix any errors.
Render chart.svg with npm exec -- ggts render chart.json and inspect the chart.`;

/** For an agent in a project that does not have ggts. */
export const PROJECT_PROMPT = `Add ggts to this project. ggts draws charts from a JSON spec, with ggplot2's grammar of graphics.
Install the CLI and the skill: bun add --dev @ggts-sh/cli @ggts-sh/skill
Read node_modules/@ggts-sh/skill/SKILL.md. The PortableSpec schema is https://ggts.sh/schema/v1.json.
Ask me which data to chart. Save the PortableSpec to chart.json.
Run bunx ggts check chart.json, read its diagnostics, and fix any errors.
Render chart.svg with bunx ggts render chart.json > chart.svg and inspect the chart.`;

export const REACT_QUICKSTART_SOURCE = `"use client";

import { GGPlot, registerAll, type PortableSpec } from "@ggts-sh/react";

registerAll();
const spec: PortableSpec = ${SANDBOX_SPEC_JSON};

export default function SalesChart() {
  return <GGPlot spec={spec} height={400} />;
}`;

export const SVELTE_QUICKSTART_SOURCE = `<script lang="ts">
  import { GGPlot, registerAll, type PortableSpec } from "@ggts-sh/svelte";

  registerAll();
  const spec: PortableSpec = ${SANDBOX_SPEC_JSON};
</script>

<GGPlot {spec} height={400} />`;

/** Pair this complete host with the gallery's complete Spec JSON as chart.json. */
export const REACT_SPEC_HOST_SOURCE = `"use client";

import { GGPlot, registerAll, normalize } from "@ggts-sh/react";
import input from "./chart.json";

registerAll();
const spec = normalize(input);

export default function Chart() {
  return <GGPlot spec={spec} />;
}`;

/** A complete framework-free program; redirect stdout to chart.svg. */
export const TYPESCRIPT_QUICKSTART_SOURCE = `import { registerAll, renderToSVGString } from "@ggts-sh/core";
import type { PortableSpec } from "@ggts-sh/spec";

registerAll();
const spec: PortableSpec = ${SANDBOX_SPEC_JSON};

console.log(renderToSVGString(spec, { width: 640, height: 400 }));`;
