/**
 * The homepage shows one chart in five languages. The TypeScript code and the
 * JSON spec must draw the same chart, and each language must have its labels.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { registerAll, renderToSVGString } from "@ggts-sh/core";
import { palmerPenguins } from "@ggts-sh/core/data";
import { validate } from "@ggts-sh/spec";

import { withPenguins } from "../apps/docs/src/lib/home/transfer/spec.ts";

const DIR = join(import.meta.dir, "../apps/docs/src/lib/home/transfer");
const spec = JSON.parse(
  withPenguins(readFileSync(join(DIR, "chart.json"), "utf8"), palmerPenguins),
) as { labs: Record<string, string> };

describe("homepage chart in five languages", () => {
  it("draws the same SVG from the TypeScript code and from the JSON spec", () => {
    const typescript = Bun.spawnSync([process.execPath, join(DIR, "chart.ts")]);
    expect(typescript.stderr.toString()).toBe("");
    const result = validate(spec);
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    registerAll();
    const svg = renderToSVGString(result.spec, { width: 680, height: 430 });
    expect(typescript.stdout.toString().trimEnd()).toBe(svg);
  });

  it("has the same labels and bottom legend in each language", () => {
    for (const file of ["chart.R", "Chart.tsx", "Chart.svelte", "chart.ts"]) {
      const source = readFileSync(join(DIR, file), "utf8");
      for (const label of Object.values(spec.labs)) expect(source, file).toContain(`"${label}"`);
      expect(source, file).toContain('"bottom"');
    }
    expect(spec.labs["title"]).toBe("Palmer penguin body mass and flipper length");
  });
});
