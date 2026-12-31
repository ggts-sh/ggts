/** Getting Started and Coming from ggplot2: the first two pages that a new reader opens. */
import { describe, expect, it } from "bun:test";

import { renderToSVGString } from "@ggts-sh/core";
import * as datasets from "@ggts-sh/core/data";

import { GUIDE_CHARTS, guideChartHtml } from "../apps/docs/src/lib/guide-charts.ts";
import { codeBlocks } from "./guide-code-contract.ts";
import { GUIDE_PAGES, guideMarkdown } from "./guide-files.ts";
import { renderMarkdown } from "./guide-markdown.ts";
import { buildGuideMarkdown, docsDiscoveryFacts } from "./gen-llms.ts";

const FACTS = docsDiscoveryFacts("https://ggts.sh");

function code(slug: string, language: string): string {
  const block = codeBlocks(guideMarkdown(slug)).find(
    (entry) => entry.language === language && entry.classification === "complete",
  );
  if (block === undefined) throw new Error(`${slug} has no complete ${language} code`);
  return block.source;
}

function labels(chart: string): string[] {
  return Object.values<string>(GUIDE_CHARTS[chart]!.labs ?? {});
}

/** The SVG that the reader gets when they run the TypeScript code. */
function run(source: string): string {
  const result = Bun.spawnSync([process.execPath, "-e", source]);
  expect(result.stderr.toString()).toBe("");
  return result.stdout.toString().trimEnd();
}

const CHARTS = [
  {
    slug: "getting-started",
    chart: "penguins",
    languages: ["tsx", "svelte", "ts"],
  },
  {
    slug: "coming-from-ggplot2",
    chart: "fuel-economy",
    languages: ["tsx", "svelte", "ts"],
  },
] as const;

for (const { slug, chart, languages } of CHARTS) {
  describe(`${slug} chart`, () => {
    it("is the chart that the TypeScript code draws", () => {
      expect(run(code(slug, "ts"))).toBe(
        renderToSVGString(GUIDE_CHARTS[chart]!, { width: 640, height: 400 }),
      );
    });

    it("has the same labels in each language", () => {
      for (const language of languages)
        for (const label of labels(chart))
          expect(code(slug, language), language).toContain(`"${label}"`);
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
  it("has no directive of the site, and gives the Bun command", () => {
    for (const page of GUIDE_PAGES) expect(buildGuideMarkdown(page, FACTS)).not.toMatch(/^:::/m);
    const page = GUIDE_PAGES.find(({ slug }) => slug === "getting-started")!;
    expect(buildGuideMarkdown(page, FACTS)).toContain(
      "```sh\nbun add @ggts-sh/react @ggts-sh/core\n```",
    );
  });
});
