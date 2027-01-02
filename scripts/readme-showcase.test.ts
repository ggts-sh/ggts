import { describe, expect, it } from "bun:test";

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { REACT_QUICKSTART_SOURCE } from "./agent-quickstart.ts";
import {
  BANNED_ADVERBS,
  CANONICAL_SENTENCE,
  GGSVELTE,
  POSSESSIVE_GGPLOT2,
  PRE_1_0,
  STALE_DOCS_ROUTES,
} from "./readme-copy-rules.ts";

const root = join(import.meta.dir, "..");
const readme = readFileSync(join(root, "README.md"), "utf8");
const svelteReadme = readFileSync(join(root, "packages/svelte/README.md"), "utf8");

function svgDimensions(svg: string): { width: number; height: number } {
  const match = /\bwidth="([\d.]+)"\s+height="([\d.]+)"/.exec(svg);
  if (match === null) throw new Error("SVG is missing width/height attributes");
  return { width: Number(match[1]), height: Number(match[2]) };
}

describe("README front door", () => {
  it("stays a 90-110 line 1.0 engineering brief with no top badge bar or gallery copy", () => {
    const lineCount = readme.trimEnd().split("\n").length;
    expect(lineCount).toBeGreaterThanOrEqual(90);
    expect(lineCount).toBeLessThanOrEqual(110);

    const lines = readme.split("\n");
    expect(lines[0]).toBe("# ggts");
    expect(lines[2]).toBe(CANONICAL_SENTENCE);
    expect(lines.slice(0, 6).join("\n")).not.toContain("img.shields.io");
    expect(lines.slice(0, 6).join("\n")).not.toContain("codecov.io");

    expect(readme).not.toContain("## Examples");
    expect(readme).not.toContain("## Themes");
    expect(readme).not.toContain("<!-- example-source:");
    expect(readme).not.toContain("apps/docs/static/previews/");
    expect(readme).not.toContain("artifacts/theme-equivalence/");
    expect(readme).not.toMatch(PRE_1_0);
    expect(readme).not.toMatch(GGSVELTE);
    expect(readme).not.toContain("/roadmap");
    expect(readme).not.toMatch(STALE_DOCS_ROUTES);
    expect(readme).not.toMatch(POSSESSIVE_GGPLOT2);
    expect(readme).not.toMatch(BANNED_ADVERBS);
  });

  it("links live docs sections without /roadmap", () => {
    for (const url of [
      "https://ggts.sh/docs",
      "https://ggts.sh/examples",
      "https://ggts.sh/themes",
      "https://ggts.sh/palettes",
      "https://ggts.sh/reference",
      "https://ggts.sh/guide/coming-from-ggplot2",
      "https://ggts.sh/guide/agents",
      "https://ggts.sh/llms.txt",
      "https://ggts.sh/llms-full.txt",
      "https://ggts.sh/schema/v1.json",
      "https://ggts.sh/guide/changelog",
    ]) {
      expect(readme).toContain(url);
    }
  });

  it("embeds wide theme-aware Kyoto hero SVGs and the 1.0x benchmark grid", () => {
    const lightPath = "docs/assets/kyoto-sakura-light.svg";
    const darkPath = "docs/assets/kyoto-sakura-dark.svg";
    expect(readme).toContain(`src="${lightPath}"`);
    expect(readme).toContain(`srcset="${darkPath}"`);
    expect(existsSync(join(root, lightPath))).toBe(true);
    expect(existsSync(join(root, darkPath))).toBe(true);

    const lightSvg = readFileSync(join(root, lightPath), "utf8");
    const darkSvg = readFileSync(join(root, darkPath), "utf8");
    for (const svg of [lightSvg, darkSvg]) {
      const { width, height } = svgDimensions(svg);
      expect(width / height).toBeGreaterThanOrEqual(2.3);
      expect(svg).not.toContain("var(--");
    }
    expect(lightSvg).not.toBe(darkSvg);

    expect(readme).toContain("<!-- framework-benchmark-charts:start -->");
    expect(readme).toContain("<!-- framework-benchmark-charts:end -->");
    expect(readme).toContain("apps/docs/static/benchmarks/bench-core-svg-grid.svg");
    expect(readme).toContain("apps/docs/static/benchmarks/bench-core-svg-grid-dark-site.svg");
    expect(readme).toContain('width="720"');
    expect(readme).toContain("(benchmarks/competitive)");
  });

  it("shows one runnable React or Svelte snippet, Bun-first install, workflow split, package badges, and negative scope", () => {
    const blocks = [...readme.matchAll(/^```([^\n]*)\n([\s\S]*?)^```/gm)].map(
      ([, language, source]) => ({
        language: (language ?? "").trim(),
        source: (source ?? "").trim(),
      }),
    );
    expect(blocks.map((block) => block.language)).toEqual(["sh", "tsx"]);
    expect(blocks[1]!.source).toBe(REACT_QUICKSTART_SOURCE.trim());
    expect(readme).toContain("bun add @ggts-sh/react");
    expect(readme).toContain("npm install @ggts-sh/react");
    expect(readme).toContain("pnpm add @ggts-sh/react");

    expect(readme).toContain("App code");
    expect(readme).toContain("Sandboxed agent");
    expect(readme).toContain("PortableSpec");
    expect(readme).toContain("layers[]");
    expect(readme).toContain("ggts check chart.json");
    expect(readme).toContain("ggts render chart.json");
    expect(readme).toContain("registerAll()");

    const packagesSection = readme.split("## Packages")[1]?.split("\n## ")[0] ?? "";
    for (const pkg of ["spec", "core", "compose", "react", "svelte", "cli", "skill"]) {
      expect(packagesSection).toContain(`@ggts-sh/${pkg}`);
      expect(packagesSection).toContain(`img.shields.io/npm/v/%40ggts-sh%2F${pkg}`);
    }
    expect(readme).toContain("img.shields.io/github/actions/workflow/status/ggts-sh/ggts/ci.yml");
    expect(readme).toContain("codecov.io/gh/ggts-sh/ggts/branch/main/graph/badge.svg");
    expect(readme).toContain("img.shields.io/badge/license-MIT");

    const negativeScope =
      readme.split("## When another library fits better")[1]?.split("\n## ")[0] ?? "";
    expect(negativeScope).toContain("uPlot");
    expect(negativeScope).toContain("deck.gl");
    expect(negativeScope).toContain("echarts-gl");
    expect(negativeScope).toMatch(/graph[- ]layout|node-link/i);
  });

  it("keeps the primary package README on the Svelte component path", () => {
    const fenceLanguages = [...svelteReadme.matchAll(/^```([^\n]*)$/gm)].map(
      ([, language]) => language,
    );

    expect(
      fenceLanguages.every(
        (language) => language === "" || language === "svelte" || language === "sh",
      ),
    ).toBe(true);
    expect(svelteReadme).toContain('from "@ggts-sh/svelte"');
    expect(svelteReadme).toContain("<GGPlot");
    expect(svelteReadme).not.toContain("const spec =");
    expect(svelteReadme).not.toContain("const built =");
    expect(svelteReadme).not.toContain("```ts");
    expect(svelteReadme).not.toContain("createPlotInteraction");
    expect(svelteReadme).not.toContain("interactionScope");
  });
});
