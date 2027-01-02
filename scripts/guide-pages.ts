/**
 * The guide pages of the docs site.
 *
 * A guide is a Markdown file in `apps/docs/src/content/guide`. The Diagnostics
 * page lists the diagnostic catalogs, so code writes it.
 *
 * A guide can name a value from the repository, for example `{{nodeRange}}`.
 * The caller reads the files, because the docs build and the scripts read them
 * in different ways: `apps/docs/src/lib/guide.ts` and `guide-files.ts`.
 */
import { TEMPORAL_PARSER_NAMES } from "@ggts-sh/spec/internal";

import { GUIDE_CATALOG, type GuideSlug } from "../apps/docs/src/lib/catalog/guide";
import { INTERACTION_DIAGNOSTIC_CATALOG } from "../packages/svelte/src/lib/interaction/interaction";
import cliPackage from "../packages/cli/package.json";
import supportMatrix from "../support-matrix.json";
import {
  FUEL_ECONOMY_SVELTE_SOURCE,
  REACT_QUICKSTART_SOURCE,
  SANDBOX_PROMPT,
  SVELTE_QUICKSTART_SOURCE,
  TYPESCRIPT_QUICKSTART_SOURCE,
} from "./agent-quickstart";
import { buildDiagnosticsMd } from "./diagnostic-guides";
import { assertGuideCodeContract } from "./guide-code-contract";
import { extractMarkdownHeadings } from "./guide-markdown";

export interface GuidePage {
  slug: string;
  title: string;
  description: string;
  markdown: string;
}

const interactionDiagnostics = Object.values(INTERACTION_DIAGNOSTIC_CATALOG)
  .map(
    (entry) => `### \`${entry.code}\`

${entry.message}

- Prop: \`${entry.prop}\`
- Severity: \`${entry.severity}\`
- Try: ${entry.suggestions.join("; ")}
- More: [${entry.docUrl}](${entry.docUrl})`,
  )
  .join("\n\n");

const VALUES: Readonly<Record<string, string>> = {
  ggtsVersion: cliPackage.version,
  releaseOfVersion1: cliPackage.version.startsWith("0.") ? "1.0.0 is not on npm yet. " : "",
  sandboxPrompt: SANDBOX_PROMPT,
  reactQuickstart: REACT_QUICKSTART_SOURCE,
  svelteQuickstart: SVELTE_QUICKSTART_SOURCE,
  typescriptQuickstart: TYPESCRIPT_QUICKSTART_SOURCE,
  fuelEconomySvelte: FUEL_ECONOMY_SVELTE_SOURCE,
  interactionDiagnostics,
  temporalParsers: TEMPORAL_PARSER_NAMES.join("`, `"),
  nodeRange: supportMatrix.node.range,
  nodeTested: supportMatrix.node.tested.join(" and "),
  nodeCanary: supportMatrix.node.canary,
  reactRange: supportMatrix.react.range,
  reactMinimum: supportMatrix.react.minimum,
  reactCurrent: supportMatrix.react.current,
  svelteRange: supportMatrix.svelte.range,
  svelteMinimum: supportMatrix.svelte.minimum,
  svelteCurrent: supportMatrix.svelte.current,
  npmVersion: supportMatrix.packageManagers.npm,
  pnpmVersion: supportMatrix.packageManagers.pnpm,
  bunVersion: supportMatrix.packageManagers.bun,
  playwrightVersion: supportMatrix.browsers.playwright,
};

/** One line for each 0.x version not already covered by a section in the changelog. */
function upgradeNoteLinks(notes: string, changelog: string): string {
  const covered = new Set(
    extractMarkdownHeadings(changelog)
      .filter(({ level }) => level === 2)
      .map(({ title }) => /^\d+\.\d+/.exec(title)?.[0])
      .filter((version): version is string => version !== undefined),
  );
  const links = new Map<string, string[]>();
  let version = "";
  for (const { level, id, title } of extractMarkdownHeadings(notes)) {
    if (level === 2) {
      version = title.split(" to ").at(-1)!;
      if (!covered.has(version)) links.set(version, []);
    }
    if (level === 3) links.get(version)?.push(`[${title}](/guide/upgrading#${id})`);
  }
  return [...links].map(([name, list]) => `- **${name}:** ${list.join("; ")}`).join("\n");
}

/** Replace each `{{name}}`. A name that has no value is an error. */
export function insertValues(
  markdown: string,
  slug: string,
  values: Readonly<Record<string, string>> = VALUES,
): string {
  return markdown.replaceAll(/\{\{(\w+)\}\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`${slug}: no value for {{${name}}}`);
    return value;
  });
}

const CATALOG_PAGES: Readonly<Partial<Record<GuideSlug, () => string>>> = {
  errors: buildDiagnosticsMd,
};

export function guidePages(readGuide: (slug: GuideSlug) => string): GuidePage[] {
  const values = {
    ...VALUES,
    upgradeNotes: upgradeNoteLinks(readGuide("upgrading"), readGuide("changelog")),
  };
  return GUIDE_CATALOG.map(({ slug, title, description }) => {
    const markdown = CATALOG_PAGES[slug]?.() ?? insertValues(readGuide(slug), slug, values);
    assertGuideCodeContract(markdown, slug);
    return { slug, title, description, markdown };
  });
}
