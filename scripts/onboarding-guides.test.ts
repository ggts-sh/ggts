/** Getting Started and Coming from ggplot2: the first two pages that a new reader opens. */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { renderToSVGString } from "@ggts-sh/core";
import * as datasets from "@ggts-sh/core/data";

import { GUIDE_CATALOG } from "../apps/docs/src/lib/catalog/guide.ts";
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

function textOf(fragment: string): string {
  return fragment.replaceAll(/<[^>]+>/g, "");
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

  it("scopes every section to its target with zero cross-target bleed", () => {
    const panels = new Map(
      [
        ...html.matchAll(
          /<section class="switch-panel" aria-labelledby="([^"]+)">([\s\S]*?)<\/section>/g,
        ),
      ].map(([, id, body]) => [id!, body!]),
    );
    for (const id of ["react", "svelte"]) {
      const panel = panels.get(id)!;
      expect(panel, id).toContain("&lt;GGPlot&gt;");
      expect(panel, id).toContain("mark layers");
      expect(panel, id).toContain("grammar layers");
      expect(panel, id).toContain("400 px");
      expect(panel, id).not.toContain("PortableSpec");
      expect(textOf(panel), id).not.toContain("validate(spec)");
    }
    const ts = panels.get("typescript-headless")!;
    expect(ts).not.toContain("&lt;GGPlot&gt;");
    expect(ts).not.toMatch(/400 ?px/);
    expect(ts).not.toContain("PortableSpec");
    expect(textOf(ts)).not.toContain("validate(spec)");

    const sandbox = panels.get("agent-sandbox")!;
    expect(sandbox).not.toContain("&lt;GGPlot&gt;");
    expect(sandbox).not.toMatch(/400 ?px/);
    expect(sandbox).toContain("PortableSpec");
    expect(textOf(sandbox)).toContain("validate(spec)");
    expect(sandbox).toContain('id="check-a-spec"');
    expect(sandbox).not.toContain('<span id="check-a-spec"></span>');

    const outside = html.slice(html.lastIndexOf("</section>"));
    expect(outside).not.toContain("&lt;GGPlot&gt;");
    expect(outside).not.toMatch(/400 ?px/);
    expect(outside).not.toContain("PortableSpec");
    expect(textOf(outside)).not.toContain("validate(spec)");

    expect(markdown).not.toContain("Save the chart as");
    expect(markdown).not.toContain("can run the file too");
  });

  it("deduplicates the shared Penguins chart below 100 KB of rendered HTML", () => {
    expect(html.match(/class="guide-chart"/g)).toHaveLength(1);
    expect(html.match(/<div class="(?:wide|narrow)">/g)).toHaveLength(2);
    expect(Buffer.byteLength(html)).toBeLessThan(100_000);
    expect(html).toContain('class="switch-chart" data-in-1 data-in-2 data-in-3');
    expect(html).not.toContain("data-in-4");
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

  it("shows the worked example React-first with synced language tabs and comparison tables", () => {
    const html = renderMarkdown(markdown, "", guideChartHtml());
    const [, options] = /role="radiogroup" aria-label="Language">(.*?)<\/div>/.exec(html)!;
    expect([...options!.matchAll(/<span>([^<]+)<\/span>/g)].map((match) => match[1])).toEqual([
      "React",
      "Svelte",
      "TypeScript",
      "R ggplot2",
    ]);
    expect(html).toContain('data-sync="language"');
    expect(html.match(/class="table-compare"/g)).toHaveLength(8);
  });

  it("uses non-affiliating inspiration attribution, omits too, and documents CoordRadial", () => {
    const catalogEntry = GUIDE_CATALOG.find(({ slug }) => slug === "coming-from-ggplot2")!;
    expect(markdown).not.toMatch(/ggplot2['’]s/i);
    expect(catalogEntry.description).not.toMatch(/ggplot2['’]s/i);
    expect(catalogEntry.description).not.toContain("The ggts form of ggplot2");
    expect(markdown).toContain("independent TypeScript implementation");
    expect(markdown).toContain("inspired by ggplot2");
    expect(markdown).toContain("hrbrthemes");
    expect(markdown).toContain("ggthemes");
    expect(markdown).toContain("no affiliation");
    expect(markdown).not.toMatch(/\btoo\b/i);
    expect(markdown).toContain("<CoordPolar");
    expect(markdown).toContain("<CoordRadial");
  });
});

describe("Docs overview", () => {
  const overview = readFileSync(
    join(import.meta.dir, "../apps/docs/src/routes/docs/+page.svelte"),
    "utf8",
  );

  it("orients human readers without an agent-feed opener and states negative scope", () => {
    expect(overview).not.toContain("Agents read");
    expect(overview).not.toContain("llms.txt");
    for (const target of [
      "/guide/getting-started",
      "/guide/coming-from-ggplot2",
      "/guide/agents",
      "/reference",
    ]) {
      expect(overview).toContain(target);
    }
    expect(overview).toContain("When another library fits better");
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
