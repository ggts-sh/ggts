/**
 * The documentation that agents read: `/llms.txt`, `/llms-full.txt`, and the
 * Markdown copy of each guide.
 *
 * The full corpus holds the text of the `@ggts-sh/skill` package, the diagnostic
 * catalogs, and the examples. It does not hold the guides, which are for human
 * readers. Every function here is pure: the routes in apps/docs read the files.
 */
import { CURRENT_EDITION, THEME_NAMES } from "@ggts-sh/spec";

import { NAVIGATION } from "../apps/docs/src/lib/catalog/navigation";
import { installCommands } from "../apps/docs/src/lib/install-commands";
import { EXAMPLE_TASKS, type ExampleTask } from "../examples/manifest";
import sveltePackage from "../packages/svelte/package.json";
import { REACT_SPEC_HOST_SOURCE } from "./agent-quickstart";
import { buildDiagnosticsMd } from "./diagnostic-guides";
import type { GuidePage } from "./guide-pages";

const SKILL_BASE = "/skill/";

const REFERENCE_DESCRIPTIONS: Readonly<Partial<Record<string, string>>> = {
  "/reference/geoms": "each Geom* layer with its defaults, stats, positions, and params",
  "/reference/stats": "each stat with its after_stat columns and compatible geoms",
  "/reference/positions": "each position adjustment with its positionParams and compatible geoms",
  "/reference/scales": "each Scale* layer for position, color, fill, and style channels",
  "/reference/guides": "GuideLegend, GuideColorbar, GuideColorsteps, GuideAxis, and GuideNone",
  "/reference/axes": "axis guides, breaks, tick labels, and grid lines",
  "/reference/labels": "plot titles, tick labels, and data labels",
  "/reference/labs": "title, subtitle, caption, and axis or legend titles",
  "/reference/facets": "FacetWrap, FacetGrid, field specs, strips, and facet diagnostics",
  "/reference/coords": "each Coord* layer with its helpers and props",
  "/reference/themes": "Theme* layers, role tokens, CSS variables, and overrides",
  "/reference/palettes": "categorical and sequential scheme names and scale helpers",
  "/reference/interactions": "inspection, selection, zoom, events, and accessibility",
  "/reference/cli": "flags, streams, exit codes, ggts check, and ggts render",
  "/guide/errors": "every error, warning, and hint code",
  "/reference/schema": "PortableSpec JSON Schema v1 and appearance editions",
};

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

const stripTrailingSlash = (url: string): string => url.replace(/\/$/, "");

export function absoluteMarkdownLinks(markdown: string, canonicalBase: string): string {
  const origin = stripTrailingSlash(canonicalBase);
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
    "> ggts is a fast agent-native implementation of the grammar of graphics in TypeScript, inspired by ggplot2.",
    "",
    "## Choose the workflow",
    "",
    "- **React, Svelte, or TypeScript apps:** inspect `package.json`, install the matching package (`@ggts-sh/react`, `@ggts-sh/svelte`, or `@ggts-sh/core` with `@ggts-sh/spec`), and write `<GGPlot>` mark layers and grammar layers (or `gg()` builder calls). Do not route app code through `chart.json` CLI output.",
    "- **Sandboxed runtime agents or headless pipelines:** write `PortableSpec` JSON (`layers[]` holds mark layers; scales, theme, coord, facet, labs, guides, and legend live in sibling top-level keys), check with `ggts check` or `validate(spec)`, render headless SVG with `ggts render`, or mount in `<GGPlot spec={spec}>` after calling `registerAll()`.",
    '- **Do not mix the two syntaxes:** framework `aes` props accept bare strings (`x: "displ"`); `PortableSpec` JSON requires channel objects (such as `{ "field": "displ" }`, `{ "value": ... }`, `{ "stat": ... }`, or `null`). `validate()` returns errors with `{ code, path, message, fix }`, and `fix.example` is a value to put at `path`.',
    "",
    "## Current release",
    "",
    ...releaseFacts(facts),
    "",
    "## Start here",
    "",
    `- [@ggts-sh/skill](${SKILL_BASE}SKILL.md): raw Markdown agent skill rules (also installed alongside @ggts-sh/cli in sandboxes)`,
    "- [llms-full.txt](/llms-full.txt): the full text of @ggts-sh/skill, every diagnostic, and every example",
    "- [JSON Schema v1](/schema/v1.json): PortableSpec JSON Schema for sandboxed and headless JSON pipelines",
    "",
    "## Guides",
    "",
    ...pages
      .filter((page) => page.slug !== "upgrading")
      .map((page) => `- [${page.title}](/guide/${page.slug}.md): ${page.description}`),
    "",
    "## Reference",
    "",
    "- [Reference](/reference.md): index of all Reference sections",
    ...NAVIGATION.reference.flatMap((group) =>
      group.entries.map((entry) => {
        const description = REFERENCE_DESCRIPTIONS[entry.path];
        return description === undefined
          ? `- [${entry.label}](${entry.path}.md)`
          : `- [${entry.label}](${entry.path}.md): ${description}`;
      }),
    ),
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
  "temporal-scales": "references/scales-and-palettes.md",
  "facets-coordinates": "references/composition-surfaces.md",
  interactions: "references/interactions.md",
  "interaction-reference": "references/interactions.md",
};

/** Guides that document the PortableSpec JSON contract and CLI validation loop. */
const SPEC_PREAMBLE_SLUGS = new Set(["agents", "errors"]);

/** `/guide/<slug>.md`: one guide, with raw same-origin skill and index links. */
export function buildGuideMarkdown(page: GuidePage, facts: DocsDiscoveryFacts): string {
  const [title = "", ...body] = page.markdown.trim().split("\n");
  const skill = SKILL_REFERENCES[page.slug] ?? "SKILL.md";
  const preamble = SPEC_PREAMBLE_SLUGS.has(page.slug)
    ? `> ggts ${facts.packageVersion}, for agents: validate PortableSpec JSON against [JSON Schema v1](/schema/v1.json) and check or render with the [CLI](/reference/cli.md) (\`ggts check\`, \`ggts render\`). Rules: [${skill}](${SKILL_BASE}${skill}). Index: [llms.txt](/llms.txt).`
    : `> ggts ${facts.packageVersion}. Rules: [${skill}](${SKILL_BASE}${skill}). Index: [llms.txt](/llms.txt).`;
  const markdown = [title, "", preamble, ...body, ""].join("\n");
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

/** Remove the `:::` directives of the site, and keep all package-manager commands in each `install` fence. */
function plainDirectives(markdown: string): string {
  return markdown.replaceAll(/^:::.*\n+/gm, "").replaceAll(
    /^```install .*\n(.*)$/gm,
    (_match, packages: string) =>
      `\`\`\`sh\n${installCommands(packages)
        .map(({ code }) => code)
        .join("\n# or: ")}`,
  );
}

/** A link between two skill files leads to its raw same-origin `/skill/` Markdown endpoint. */
function skillLinks(markdown: string, file: string, canonicalBase: string): string {
  const origin = stripTrailingSlash(canonicalBase);
  return markdown.replaceAll(/\]\((?!https?:|\/|#)([^)\s]+)\)/g, (_match, target: string) => {
    return `](${new URL(target, `${origin}${SKILL_BASE}${file}`).href})`;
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
      skillLinks(markdown.replace(/^---\n[\s\S]*?\n---\n/, ""), path, facts.canonicalBase),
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
