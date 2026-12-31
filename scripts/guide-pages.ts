/**
 * The guide pages of the docs site.
 *
 * A guide is a Markdown file in `apps/docs/src/content/guide`. The errors page
 * and the advisories page list a diagnostic catalog, so code writes them.
 *
 * A guide can name a value from the repository, for example `{{nodeRange}}`.
 * The caller reads the files, because the docs build and the scripts read them
 * in different ways: `apps/docs/src/lib/guide.ts` and `guide-files.ts`.
 */
import { CURRENT_EDITION } from "@ggts-sh/spec";
import { TEMPORAL_PARSER_NAMES } from "@ggts-sh/spec/internal";

import { GUIDE_CATALOG, type GuideSlug } from "../apps/docs/src/lib/catalog/guide";
import { INTERACTION_DIAGNOSTIC_CATALOG } from "../packages/svelte/src/lib/interaction/interaction";
import supportMatrix from "../support-matrix.json";
import {
  REACT_QUICKSTART_SOURCE,
  SANDBOX_COMMANDS,
  SANDBOX_INSTALL,
  SANDBOX_PROMPT,
  SANDBOX_SPEC_JSON,
  SVELTE_QUICKSTART_SOURCE,
  TYPESCRIPT_QUICKSTART_SOURCE,
} from "./agent-quickstart";
import { buildAdvisoriesMd, buildErrorsMd } from "./diagnostic-guides";
import { assertGuideCodeContract } from "./guide-code-contract";
import {
  QUICKSTART_BUILDER_FRAGMENT,
  QUICKSTART_CLI_FRAGMENT,
  QUICKSTART_HEADLESS_FRAGMENT,
  QUICKSTART_PAGE_FILENAME,
  QUICKSTART_PAGE_SVELTE,
  QUICKSTART_PORTABLE_SPEC_FRAGMENT,
} from "./quickstart";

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
  sandboxInstall: SANDBOX_INSTALL,
  sandboxPrompt: SANDBOX_PROMPT,
  sandboxSpec: SANDBOX_SPEC_JSON,
  sandboxCommands: SANDBOX_COMMANDS,
  reactQuickstart: REACT_QUICKSTART_SOURCE,
  svelteQuickstart: SVELTE_QUICKSTART_SOURCE,
  typescriptQuickstart: TYPESCRIPT_QUICKSTART_SOURCE,
  quickstartFile: QUICKSTART_PAGE_FILENAME,
  quickstartPage: QUICKSTART_PAGE_SVELTE,
  quickstartSpec: QUICKSTART_PORTABLE_SPEC_FRAGMENT,
  quickstartHeadless: QUICKSTART_HEADLESS_FRAGMENT,
  quickstartCli: QUICKSTART_CLI_FRAGMENT,
  quickstartBuilder: QUICKSTART_BUILDER_FRAGMENT,
  interactionDiagnostics,
  edition: String(CURRENT_EDITION),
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

/** Replace each `{{name}}`. A name that has no value is an error. */
export function insertValues(markdown: string, slug: string): string {
  return markdown.replaceAll(/\{\{(\w+)\}\}/g, (_match, name: string) => {
    const value = VALUES[name];
    if (value === undefined) throw new Error(`${slug}: no value for {{${name}}}`);
    return value;
  });
}

const CATALOG_PAGES: Readonly<Partial<Record<GuideSlug, () => string>>> = {
  errors: buildErrorsMd,
  advisories: buildAdvisoriesMd,
};

export function guidePages(readGuide: (slug: GuideSlug) => string): GuidePage[] {
  return GUIDE_CATALOG.map(({ slug, title, description }) => {
    const markdown = CATALOG_PAGES[slug]?.() ?? insertValues(readGuide(slug), slug);
    assertGuideCodeContract(markdown, slug);
    return { slug, title, description, markdown };
  });
}
