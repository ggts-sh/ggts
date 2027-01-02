/** Getting Started and Coming from ggplot2: the first two pages that a new reader opens. */
import { describe, expect, it } from "bun:test";
import { join } from "node:path";

import { renderToSVGString } from "@ggts-sh/core";
import * as datasets from "@ggts-sh/core/data";

import { GUIDE_CHARTS, guideChartHtml } from "../apps/docs/src/lib/guide-charts.ts";
import { codeBlocks } from "./guide-code-contract.ts";
import { GUIDE_PAGES, guideMarkdown } from "./guide-files.ts";
import { renderMarkdown } from "./guide-markdown.ts";
import { buildGuideMarkdown, buildLlmsFull, docsDiscoveryFacts } from "./gen-llms.ts";

const FACTS = docsDiscoveryFacts("https://ggts.sh");

function code(slug: string, language: string): string {
  const block = codeBlocks(guideMarkdown(slug)).find(
    (entry) => entry.language === language && entry.classification === "complete",
  );
  if (block === undefined) throw new Error(`${slug} has no complete ${language} code`);
  return block.source;
}

/** Run code as a reader of the examples workspace, which has React and every ggts package. */
function run(source: string): string {
  const result = Bun.spawnSync([process.execPath, "-e", source], {
    cwd: join(import.meta.dir, "../examples"),
  });
  expect(result.stderr.toString()).toBe("");
  return result.stdout.toString().trimEnd();
}

/** The geometry and the colors of every mark, axis, and guide. */
function drawing(svg: string): string[] {
  return [...svg.matchAll(/ (?:d|cx|cy|points|fill|stroke|fill-opacity|opacity)="([^"]+)"/g)]
    .map((match) => match[1]!)
    .filter((value) => !value.startsWith("url("))
    .toSorted();
}

/** The `<GGPlot>` element with one space between its parts. */
function plotElement(source: string): string {
  return /<GGPlot[\s\S]*<\/GGPlot>/.exec(source)![0].replaceAll(/\s+/g, " ");
}

for (const { slug, chart } of [
  { slug: "getting-started", chart: "penguins" },
  { slug: "coming-from-ggplot2", chart: "fuel-economy" },
]) {
  describe(`${slug} chart`, () => {
    const spec = GUIDE_CHARTS[chart]!;

    it("is the chart that the TypeScript code draws", () => {
      expect(run(code(slug, "ts"))).toBe(renderToSVGString(spec, { width: 640, height: 400 }));
    });

    it("is the chart that the React code draws on a server", () => {
      const component = code(slug, "tsx").replace("export default function", "function");
      const name = /function (\w+)/.exec(component)![1]!;
      const html = run(
        `import { renderToString } from "react-dom/server";\n${component}\nconsole.log(renderToString(<${name} />));`,
      );
      const expected = drawing(renderToSVGString(spec, { width: 832, height: 400 }));
      expect(expected.length).toBeGreaterThan(300);
      expect(drawing(html)).toEqual(expected);
    });

    it("has the same elements in Svelte as in React", () => {
      expect(plotElement(code(slug, "svelte"))).toBe(plotElement(code(slug, "tsx")));
    });
  });
}

describe("Getting Started", () => {
  const markdown = guideMarkdown("getting-started");
  const html = renderMarkdown(markdown, "", guideChartHtml());
  const groups = [...html.matchAll(/role="radiogroup" aria-label="([^"]+)">(.*?)<\/div>/g)].map(
    ([, label, options]) => ({
      label,
      options: [...options!.matchAll(/<span>([^<]+)<\/span>/g)].map((match) => match[1]),
    }),
  );

  it("opens with the four targets", () => {
    expect(groups[0]).toEqual({
      label: "Target",
      options: ["React", "Svelte", "TypeScript headless", "Agent sandbox"],
    });
    expect(html.indexOf("<h1")).toBeLessThan(html.indexOf('class="switch"'));
    expect(html.slice(0, html.indexOf('class="switch"'))).not.toContain("<p>");
  });

  it("gives each target its install command for three package managers", () => {
    expect(groups.slice(1)).toEqual(
      Array.from({ length: 4 }, () => ({
        label: "Package manager",
        options: ["bun", "npm", "pnpm"],
      })),
    );
  });

  it("reaches a chart in 10 to 15 lines and shows no JSON spec", () => {
    for (const language of ["tsx", "svelte", "ts"]) {
      const lines = code("getting-started", language).split("\n").length;
      expect(lines, language).toBeGreaterThanOrEqual(10);
      expect(lines, language).toBeLessThanOrEqual(15);
    }
    expect(codeBlocks(markdown).map((block) => block.language)).not.toContain("json");
  });

  it("lists each bundled dataset with its row count", () => {
    for (const [name, rows] of Object.entries(datasets)) {
      if (!Array.isArray(rows)) continue;
      expect(markdown).toMatch(
        new RegExp(`\\| \`${name}\` *\\| ${rows.length.toLocaleString("en-US")} `),
      );
    }
  });
});

describe("Coming from ggplot2", () => {
  const markdown = guideMarkdown("coming-from-ggplot2");

  it("maps each part of the grammar", () => {
    for (const part of [
      "Aesthetics",
      "Mark layers",
      "Grammar layers",
      "Stats",
      "Scales",
      "Facets",
      "Coordinates",
      "Themes",
    ]) {
      const section = markdown.split(`\n## ${part}\n`)[1]?.split("\n## ")[0];
      expect(section, part).toMatch(/^\| (?:ggplot2|R) +\| ggts +\|$/m);
    }
  });

  it("shows the worked example in R and in each surface of ggts", () => {
    const html = renderMarkdown(markdown, "", guideChartHtml());
    expect(html).toContain('role="radiogroup" aria-label="Language"');
    for (const label of ["R ggplot2", "React", "Svelte", "TypeScript"])
      expect(html).toContain(`<span>${label}</span>`);
  });
});

describe("guide Markdown for agents", () => {
  it("has no directive and no old heading id of the site, and keeps all three package managers", () => {
    for (const page of GUIDE_PAGES) {
      expect(buildGuideMarkdown(page, FACTS)).not.toMatch(/^:::|^#.*\{#/m);
    }
    expect(buildLlmsFull([], [], FACTS)).not.toMatch(/^#.*\{#/m);
    const gettingStarted = buildGuideMarkdown(
      GUIDE_PAGES.find(({ slug }) => slug === "getting-started")!,
      FACTS,
    );
    expect(gettingStarted).toContain("bun add @ggts-sh/react @ggts-sh/core");
    expect(gettingStarted).toContain("npm install @ggts-sh/react @ggts-sh/core");
    expect(gettingStarted).toContain("pnpm add @ggts-sh/react @ggts-sh/core");
  });
});
