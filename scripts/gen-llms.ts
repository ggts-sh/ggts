/**
 * The documentation that agents read: `/llms.txt`, `/llms-full.txt`, and the
 * Markdown copy of each guide.
 *
 * The full corpus holds the text of the `@ggts-sh/skill` package, the diagnostic
 * catalogs, and the examples. It does not hold the guides, which are for human
 * readers. Every function here is pure: the routes in apps/docs read the files.
 */
import { CURRENT_EDITION, THEME_NAMES } from "@ggts-sh/spec";

import { installCommands } from "../apps/docs/src/lib/install-commands";
import { EXAMPLE_TASKS, type ExampleTask } from "../examples/manifest";
import sveltePackage from "../packages/svelte/package.json";
import { REACT_SPEC_HOST_SOURCE } from "./agent-quickstart";
import { buildDiagnosticsMd } from "./diagnostic-guides";
import type { GuidePage } from "./guide-pages";

const SKILL_ON_GITHUB = "https://github.com/ggts-sh/ggts/blob/main/packages/skill/";

export interface LlmsExampleEntry {
  id: string;
  title: string;
  description: string;
  tags: readonly string[];
  task: ExampleTask;
}

export interface LlmsFullExample extends LlmsExampleEntry {
  /** Canonical PortableSpec, pretty-printed JSON. */
  specJSON: string;
  /** The Example.svelte source. */
  svelteSource: string;
  /** Authored React host behavior when the example has a dedicated adapter version. */
  reactSource?: string;
  prunedRows?: number;
}

export interface DocsDiscoveryFacts {
  canonicalBase: string;
  packageVersion: string;
  currentEdition: number;
  themeNames: readonly string[];
}

export function docsDiscoveryFacts(canonicalBase: string): DocsDiscoveryFacts {
  return {
    canonicalBase,
    packageVersion: sveltePackage.version,
    currentEdition: CURRENT_EDITION,
    themeNames: THEME_NAMES,
  };
}

export function markdownOutsideFences(markdown: string): string {
  let fenced = false;
  return markdown
    .split("\n")
    .filter((line) => {
      if (line.trimStart().startsWith("```")) {
        fenced = !fenced;
        return false;
      }
      return !fenced;
    })
    .join("\n");
}

function absoluteMarkdownLinks(markdown: string, canonicalBase: string): string {
  const origin = canonicalBase.replace(/\/$/, "");
  let fenced = false;
  return markdown
    .split("\n")
    .map((line) => {
      if (line.trimStart().startsWith("```")) {
        fenced = !fenced;
        return line;
      }
      if (fenced) return line;
      return line.replaceAll(/\]\((\/[^)\s]*)\)/g, (_match, path: string) => `](${origin}${path})`);
    })
    .join("\n");
}

function releaseFacts(facts: DocsDiscoveryFacts): string[] {
  return [
    `- Package version: ${facts.packageVersion}`,
    `- Defaults edition: ${String(facts.currentEdition)}`,
    `- Registered chart themes (${String(facts.themeNames.length)}): ${facts.themeNames.join(", ")}`,
  ];
}

/** `/llms.txt`: an index in the shape that https://llmstxt.org describes. */
export function buildLlmsIndex(
  pages: readonly GuidePage[],
  examples: readonly LlmsExampleEntry[],
  facts: DocsDiscoveryFacts = docsDiscoveryFacts("https://ggts.sh"),
): string {
  const lines = [
    "# ggts",
    "",
    "> ggplot2's grammar of graphics for TypeScript. A chart is a PortableSpec: strict JSON with data, aesthetics, and layers. The CLI checks and renders a spec without a browser. React and Svelte components render the same spec. validate() returns errors with { code, path, message, fix }, and fix.example is a value to put at path.",
    "",
    "## Current release",
    "",
    ...releaseFacts(facts),
    "",
    "## Start here",
    "",
    "- [JSON Schema v1](/schema/v1.json): the schema of a PortableSpec",
    "- [llms-full.txt](/llms-full.txt): the text of the @ggts-sh/skill package, every diagnostic, and every example",
    `- [@ggts-sh/skill](${SKILL_ON_GITHUB}SKILL.md): the agent skill, installed from npm with @ggts-sh/cli`,
    "",
    "## Guides",
    "",
    ...pages.map((page) => `- [${page.title}](/guide/${page.slug}.md): ${page.description}`),
    "",
    "## Reference",
    "",
    "- [Geoms](/reference/geoms): each Geom* component with its defaults, stats, positions, and params",
    "- [Stats](/reference/stats): each stat with its after_stat columns and geoms",
    "- [Positions](/reference/positions): each position adjustment with its positionParams and geoms",
    "- [Scales](/reference/scales): each Scale* component for position, color, fill, and style channels",
    "- [Guides and legends](/reference/guides): GuideLegend, GuideColorbar, GuideColorsteps, GuideAxis, and GuideNone",
    "- [Axes and ticks](/reference/axes): axis guides, breaks, tick labels, and grid lines",
    "- [Labels](/reference/labels): plot titles, tick labels, and data labels",
    "- [Labs](/reference/labs): title, subtitle, caption, and the title of each axis and legend",
    "- [Coords](/reference/coords): each Coord* component",
    "- [Interactions](/reference/interactions): inspection, selection, zoom, events, and accessibility",
    "- [CLI](/reference/cli): ggts check and ggts render",
    "",
    "## Examples",
  ];
  for (const task of EXAMPLE_TASKS) {
    lines.push("", `### ${task}`, "");
    for (const ex of examples) {
      if (ex.task !== task) continue;
      const href = `/examples/${ex.id}`;
      lines.push(
        ex.description.trim() === ""
          ? `- [${ex.title}](${href})`
          : `- [${ex.title}](${href}): ${ex.description}`,
      );
    }
  }
  lines.push("");
  return absoluteMarkdownLinks(lines.join("\n"), facts.canonicalBase);
}

/** The skill file that states the rules of a guide in the form that an agent needs. */
const SKILL_REFERENCES: Readonly<Record<string, string>> = {
  agents: "SKILL.md",
  "getting-started": "SKILL.md",
  "coming-from-ggplot2": "references/geoms-and-stats.md",
  "statistics-positions": "references/geoms-and-stats.md",
  "scales-guides": "references/scales-and-palettes.md",
  "facets-coordinates": "references/composition-surfaces.md",
  interactions: "references/interactions.md",
  "interaction-reference": "references/interactions.md",
};

/** `/guide/<slug>.md`: one guide, with the addresses of the schema, the skill, and the index. */
export function buildGuideMarkdown(page: GuidePage, facts: DocsDiscoveryFacts): string {
  const [title = "", ...body] = page.markdown.trim().split("\n");
  const skill = SKILL_REFERENCES[page.slug] ?? "SKILL.md";
  const markdown = [
    title,
    "",
    `> ggts ${facts.packageVersion}, for agents: check a spec against the [JSON Schema](/schema/v1.json). Read [${skill}](${SKILL_ON_GITHUB}${skill}) in @ggts-sh/skill for the rules. [llms.txt](/llms.txt) lists every page.`,
    ...body,
    "",
  ].join("\n");
  return absoluteMarkdownLinks(
    plainHeadings(plainFences(plainDirectives(markdown))),
    facts.canonicalBase,
  );
}

/** Remove the old ids of a heading. */
function plainHeadings(markdown: string): string {
  return markdown.replaceAll(/^(#{1,4} .*) \{#[a-z0-9# -]+\}$/gm, "$1");
}

/** Remove the flags that only this repository reads, such as `complete`. */
function plainFences(markdown: string): string {
  return markdown.replaceAll(/^```(\w+) .*$/gm, (_match, language: string) =>
    language === "prompt" ? "```text" : `\`\`\`${language}`,
  );
}

/** Remove the `:::` directives of the site, and write each `install` fence as its Bun command. */
function plainDirectives(markdown: string): string {
  return markdown
    .replaceAll(/^:::.*\n+/gm, "")
    .replaceAll(
      /^```install .*\n(.*)$/gm,
      (_match, packages: string) => `\`\`\`sh\n${installCommands(packages)[0]!.code}`,
    );
}

/** A link between two skill files leads to the file on GitHub. */
function skillLinks(markdown: string, file: string): string {
  return markdown.replaceAll(/\]\((?!https?:|\/|#)([^)\s]+)\)/g, (_match, target: string) => {
    return `](${new URL(target, SKILL_ON_GITHUB + file).href})`;
  });
}

/**
 * Cap a spec's inline data for the llms-full listing (a 10k-row canvas
 * example would otherwise dominate the file): values arrays and column
 * arrays are truncated to `maxRows`, and the count of pruned rows is
 * returned so the listing can say so. The spec's structure is untouched.
 */
export function pruneSpecData(spec: unknown, maxRows = 20): { spec: unknown; prunedRows: number } {
  let prunedRows = 0;
  const pruneData = (data: unknown): unknown => {
    if (typeof data !== "object" || data === null) return data;
    const d = data as Record<string, unknown>;
    if (Array.isArray(d["values"]) && d["values"].length > maxRows) {
      prunedRows += d["values"].length - maxRows;
      return { ...d, values: d["values"].slice(0, maxRows) };
    }
    if (typeof d["columns"] === "object" && d["columns"] !== null) {
      const columns = d["columns"] as Record<string, unknown>;
      let pruned = false;
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(columns)) {
        if (Array.isArray(v) && v.length > maxRows) {
          if (!pruned) prunedRows += v.length - maxRows;
          pruned = true;
          out[k] = v.slice(0, maxRows);
        } else {
          out[k] = v;
        }
      }
      return pruned ? { ...d, columns: out } : d;
    }
    return data;
  };
  if (typeof spec !== "object" || spec === null) return { spec, prunedRows };
  const s = spec as Record<string, unknown>;
  const out: Record<string, unknown> = { ...s };
  if (out["data"] !== undefined) out["data"] = pruneData(out["data"]);
  if (typeof out["datasets"] === "object" && out["datasets"] !== null) {
    const datasets: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(out["datasets"] as Record<string, unknown>)) {
      datasets[k] = pruneData(v);
    }
    out["datasets"] = datasets;
  }
  return { spec: out, prunedRows };
}

/** A file of the skill package, for example `references/react.md`. */
export interface SkillFile {
  path: string;
  markdown: string;
}

/** `/llms-full.txt`: the skill text, every diagnostic, and every example. */
export function buildLlmsFull(
  skill: readonly SkillFile[],
  examples: readonly LlmsFullExample[],
  facts: DocsDiscoveryFacts = docsDiscoveryFacts("https://ggts.sh"),
): string {
  const parts = [
    "# ggts: full documentation for agents",
    "",
    "PortableSpec schema: [/schema/v1.json](/schema/v1.json). Index: [/llms.txt](/llms.txt).",
    "",
    "## Current release",
    "",
    ...releaseFacts(facts),
    "",
    "---",
    "",
  ];
  const text = [
    ...skill.map(({ path, markdown }) =>
      skillLinks(markdown.replace(/^---\n[\s\S]*?\n---\n/, ""), path),
    ),
    buildDiagnosticsMd(),
  ];
  for (const markdown of text) {
    parts.push(plainHeadings(plainFences(markdown.trim())), "", "---", "");
  }
  parts.push(
    "# React gallery host",
    "",
    "Save the Spec JSON of an example as chart.json beside this component. A note marks each example with omitted rows. Its gallery page has every row.",
    "",
    "```tsx",
    REACT_SPEC_HOST_SOURCE,
    "```",
    "",
    "# Examples",
    "",
  );
  for (const ex of examples) {
    parts.push(`## ${ex.title} (${ex.id})`, "");
    if (ex.description.trim() !== "") {
      parts.push(ex.description, "");
    }
    if ((ex.prunedRows ?? 0) > 0)
      parts.push(
        `Data sample: ${String(ex.prunedRows)} rows omitted. The gallery page has the complete spec.`,
        "",
      );
    parts.push(
      `Tags: ${ex.tags.join(", ")}`,
      "",
      "Spec (canonical PortableSpec JSON):",
      "",
      "```json",
      ex.specJSON.trim(),
      "```",
      "",
      "Svelte usage:",
      "",
      "```svelte",
      ex.svelteSource.trim(),
      "```",
      "",
    );
    if (ex.reactSource !== undefined) {
      parts.push("React usage:", "", "```tsx", ex.reactSource.trim(), "```", "");
    }
  }
  return absoluteMarkdownLinks(parts.join("\n"), facts.canonicalBase);
}
