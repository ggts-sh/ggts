import { join } from "node:path";
import { pathToFileURL } from "node:url";

import * as spec from "@ggts-sh/spec";

import { DOCS_ROUTES } from "../apps/docs/src/lib/generated/routes.ts";
import { navigationHeading } from "../apps/docs/src/lib/catalog/navigation.ts";
import { THEME_SHELLS } from "../apps/docs/src/lib/catalog/theme-reference.ts";
import type { DocsRouteMetadata } from "../apps/docs/src/lib/route-types.ts";
import type { DocsSearchEntry } from "../apps/docs/src/lib/search-types.ts";
import { EXAMPLES } from "../examples/manifest.ts";
import * as datasets from "../packages/core/src/data/index.ts";
import { coordReferenceList } from "../packages/spec/src/coord-reference.ts";
import { geomReferenceList } from "../packages/spec/src/geom-reference.ts";
import { guideReferenceList } from "../packages/spec/src/guide-reference.ts";
import { positionReferenceList } from "../packages/spec/src/position-reference.ts";
import {
  scaleReferenceList,
  scaleReferencePrimaries,
} from "../packages/spec/src/scale-reference.ts";
import { statReferenceList } from "../packages/spec/src/stat-reference.ts";
import { defineArtifact, formatGeneratedSource } from "./artifact.ts";
import { CLI_REFERENCE_OPTIONS } from "./cli-docs.ts";
import { buildDiagnosticDocs } from "./diagnostic-docs.ts";
import { docsRoutesArtifact } from "./gen-docs-routes.ts";
import { manifestArtifact } from "./gen-manifest.ts";

export type { DocsSearchEntry } from "../apps/docs/src/lib/search-types.ts";

const SEARCH_EXACT_ALIASES: Readonly<Record<string, readonly string[]>> = {
  "/guide/scales-guides#date-and-time-axes": ["date axis"],
  "/guide/interactions#inspection": ["tooltip"],
  "/guide/production#server-and-export": ["server render"],
  "/guide/production#rendering": ["canvas selection"],
  "/reference/labs": ["labs", "plot title", "axis title"],
  "/reference/axes": ["axis", "ticks", "GuideAxis", "tick labels"],
  "/reference/labels": ["GeomText", "GeomLabel", "data labels"],
  "/reference/axes#scale-breaks-labels": ["breaks", "tick format"],
  "/reference/axes#guide-axis": ["showTicks", "collision"],
};

/** Exports without a reference page of their own, and the section that documents each one. */
const API_SEARCH_TARGETS: readonly { names: readonly string[]; summary: string; href: string }[] = [
  {
    names: ["GGPlot"],
    summary: "Chart component of @ggts-sh/react and @ggts-sh/svelte.",
    href: "/guide/getting-started",
  },
  {
    names: ["GGPlotStatic"],
    summary: "Chart component without the interaction code.",
    href: "/guide/production#static-charts",
  },
  {
    names: ["gg", "aes"],
    summary: "Build a PortableSpec in TypeScript with @ggts-sh/spec.",
    href: "/guide/getting-started#building-specs-in-typescript",
  },
  {
    names: ["PortableSpec", "normalize"],
    summary: "The JSON contract that each authoring surface produces.",
    href: "/guide/getting-started#the-portablespec-contract",
  },
  {
    names: ["validate"],
    summary: "Check a spec and get a list of errors.",
    href: "/guide/getting-started#the-validate-loop",
  },
  {
    names: ["lintSpec"],
    summary: "Find valid specs that make misleading charts.",
    href: "/guide/advisories#spec-lint-advisories-ggts-sh-spec-lintspec",
  },
  {
    names: ["renderToSVGString"],
    summary: "Render a spec to an SVG string without a DOM.",
    href: "/guide/getting-started#headless-rendering",
  },
  {
    names: ["registerAll", "registerBasic"],
    summary: "Register the geoms, stats, and scale kinds that a chart needs.",
    href: "/guide/production#bundle-size",
  },
  {
    names: ["Facet", "FacetWrap"],
    summary: "Repeat a chart in one panel for each group.",
    href: "/guide/facets-coordinates#facet-a-comparison",
  },
  {
    names: ["FacetGrid"],
    summary: "Put the panels in rows and columns, one field for each direction.",
    href: "/guide/facets-coordinates#size-grid-panels-by-scale-length",
  },
  {
    names: ["Scale"],
    summary: "Component that takes a scales object as its value.",
    href: "/guide/scales-guides#categorical-color",
  },
  {
    names: ["Coord"],
    summary: "Component that takes a coordinate object as its value.",
    href: "/reference/coords#escape-hatch",
  },
  {
    names: ["Guides"],
    summary: "Component that takes a guides object as its value.",
    href: "/reference/guides#how-to-set",
  },
  {
    names: [
      "scaleDiscreteManual",
      "scale_discrete_manual",
      "scaleDiscreteIdentity",
      "scale_discrete_identity",
      "scaleContinuousIdentity",
      "scale_continuous_identity",
    ],
    summary: "Set one manual or identity scale on several aesthetics.",
    href: "/guide/scales-guides#continuous-binned-manual-and-identity-color",
  },
  {
    names: ["scaleType", "scale_type"],
    summary: "Get the default scale type for an aesthetic and a kind of data.",
    href: "/guide/scales-guides#continuous-binned-manual-and-identity-color",
  },
  {
    names: ["Inspect", "Tooltip"],
    summary: "Show the data of a mark on hover and focus.",
    href: "/guide/interactions#inspection",
  },
  {
    names: ["createPlotInteraction"],
    summary: "Share selection, emphasis, and zoom between charts.",
    href: "/guide/interactions#shared-controlled-state",
  },
  {
    names: ["Theme", ...THEME_SHELLS.map((shell) => shell.component)],
    summary: "Theme component: pass role overrides as props.",
    href: "/reference/themes#components",
  },
  {
    names: Object.keys(datasets).filter((name) => !name.endsWith("_CITATION")),
    summary: "Bundled dataset in @ggts-sh/core/data.",
    href: "/guide/getting-started#bundled-data",
  },
];

const OUTPUT_PATH = join(
  import.meta.dir,
  "..",
  "apps",
  "docs",
  "src",
  "lib",
  "generated",
  "search-index.ts",
);

function routeId(path: string): string {
  return path === "/" ? "home" : path.slice(1).replaceAll("/", "-");
}

function cleanTitle(title: string): string {
  return title.replace(/ — ggts(?: gallery)?$/, "");
}

/**
 * Helper names that find each scale page: the documented helper, its ggplot2
 * spelling, and every export of the package that is the same function
 * (`scale_size` for `scaleSizeContinuous`, `scaleColorGray` for `scaleColorGrey`).
 */
function scaleSearchNames(): (readonly [path: string, names: readonly string[]])[] {
  const namesBySlug = new Map(
    scaleReferenceList().map((scale) => [scale.slug, [scale.helper, `scale_${scale.slug}`]]),
  );
  const documented = new Set([...namesBySlug.values()].flat());
  const helpers: Readonly<Record<string, unknown>> = spec;
  const slugByHelper = new Map(
    scaleReferencePrimaries().map((scale) => [helpers[scale.helper], scale.slug]),
  );
  for (const [name, helper] of Object.entries(helpers)) {
    const slug = slugByHelper.get(helper);
    if (slug !== undefined && !documented.has(name)) namesBySlug.get(slug)!.push(name);
  }
  return [...namesBySlug].map(([slug, names]) => [`/reference/scales/${slug}`, names] as const);
}

/** Helper names and ggplot2 spellings that find each reference detail page. */
function referenceSearchNames(): ReadonlyMap<string, readonly string[]> {
  return new Map<string, readonly string[]>([
    ...geomReferenceList().map(
      (geom) => [`/reference/geoms/${geom.slug}`, [`geom_${geom.name}`]] as const,
    ),
    ...statReferenceList().map(
      (stat) => [`/reference/stats/${stat.slug}`, [`stat_${stat.name}`]] as const,
    ),
    ...positionReferenceList().map(
      (position) =>
        [`/reference/positions/${position.slug}`, [`position_${position.name}`]] as const,
    ),
    ...scaleSearchNames(),
    ...coordReferenceList().map(
      (coord) =>
        [
          `/reference/coords/${coord.slug}`,
          [coord.helper, coord.helperAlias, ...coord.alsoHelpers, ...coord.alsoExportedAs].filter(
            (name) => name !== "",
          ),
        ] as const,
    ),
    ...guideReferenceList().map(
      (guide) => [`/reference/guides/${guide.slug}`, [guide.helper, guide.helperAlias]] as const,
    ),
  ]);
}

function appendRouteEntries(entries: DocsSearchEntry[]): void {
  const routes: readonly DocsRouteMetadata[] = DOCS_ROUTES;
  const searchNames = referenceSearchNames();
  for (const route of routes) {
    if (!route.index || route.kind !== "page" || route.path.startsWith("/examples/")) continue;
    const pageTitle = cleanTitle(route.title);
    const section = navigationHeading(route.path);
    const apiNames = searchNames.get(route.path);
    const kind = apiNames === undefined ? "page" : "api";
    entries.push({
      id: `${kind}:${routeId(route.path)}`,
      kind,
      title: pageTitle,
      summary: route.description,
      href: route.path,
      keywords: section === undefined ? [] : [section],
      exact: [pageTitle, ...(apiNames ?? []), ...(SEARCH_EXACT_ALIASES[route.path] ?? [])],
    });
    for (const heading of route.headings ?? []) {
      if (route.path === "/reference/cli" && heading.level === 3) continue;
      entries.push({
        id: `heading:${routeId(route.path)}:${heading.id}`,
        kind: "heading",
        title: heading.title,
        summary: `${heading.title} in ${pageTitle}. ${route.description}`,
        href: `${route.path}#${heading.id}`,
        keywords: [pageTitle, section ?? "documentation"],
        exact: [heading.title, ...(SEARCH_EXACT_ALIASES[`${route.path}#${heading.id}`] ?? [])],
      });
    }
  }
}

function appendExampleEntries(entries: DocsSearchEntry[]): void {
  for (const example of EXAMPLES) {
    entries.push({
      id: `example:${example.id.replaceAll("/", ":")}`,
      kind: "example",
      title: example.title,
      summary:
        example.description.trim() === ""
          ? `${example.title} (${example.docsSection})`
          : example.description,
      href: `/examples/${example.id}`,
      keywords: [example.title, example.docsSection, ...example.tags],
      exact: [example.title],
    });
  }
}

function appendApiSearchTargets(entries: DocsSearchEntry[]): void {
  for (const { names, summary, href } of API_SEARCH_TARGETS) {
    for (const name of names) {
      entries.push({
        id: `api:${name}`,
        kind: "api",
        title: name,
        summary,
        href,
        keywords: [],
        exact: [name],
      });
    }
  }
}

function appendDiagnosticEntries(entries: DocsSearchEntry[]): void {
  for (const diagnostic of buildDiagnosticDocs()) {
    entries.push({
      id: `diagnostic:${diagnostic.source}:${diagnostic.code}`,
      kind: "diagnostic",
      title: `${diagnostic.code} · ${diagnostic.source}`,
      summary: diagnostic.why,
      href: `/guide/errors#${diagnostic.anchor}`,
      keywords: [diagnostic.source, diagnostic.severity, diagnostic.fix],
      exact: [diagnostic.code, `${diagnostic.source}:${diagnostic.code}`],
    });
  }
}

function appendCliEntries(entries: DocsSearchEntry[]): void {
  for (const option of CLI_REFERENCE_OPTIONS) {
    entries.push({
      id: `cli:${option.anchor}`,
      kind: "cli",
      title: option.flag,
      summary: option.description,
      href: `/reference/cli#${option.anchor}`,
      keywords: [option.value, ...option.aliases, option.detail ?? ""].filter(Boolean),
      exact: [option.flag, ...option.aliases],
    });
  }
}

export function createDocsSearchEntries(): DocsSearchEntry[] {
  const entries: DocsSearchEntry[] = [];
  appendRouteEntries(entries);
  appendExampleEntries(entries);
  appendApiSearchTargets(entries);
  appendDiagnosticEntries(entries);
  appendCliEntries(entries);
  return validateDocsSearchEntries(entries);
}

export function validateDocsSearchEntries<Entry extends DocsSearchEntry>(
  entries: Entry[],
): Entry[] {
  const routes: readonly DocsRouteMetadata[] = DOCS_ROUTES;
  const publicRoutes = new Map(
    routes
      .filter((route) => route.index && route.kind === "page")
      .map((route) => [route.path, route] as const),
  );
  // Set<string>, not the inferred union of the known anchors: this is looked up
  // with anchors parsed out of arbitrary hrefs, and Set.has on a literal-union
  // set rejects the very inputs the check exists to reject.
  const cliAnchors = new Set<string>(CLI_REFERENCE_OPTIONS.map((option) => option.anchor));
  const ids = new Set<string>();
  const hrefTitles = new Set<string>();
  for (const entry of entries) {
    if (entry.id.trim() === "" || entry.title.trim() === "" || entry.summary.trim() === "") {
      throw new Error(`Invalid docs search entry ${entry.id || "(missing id)"}: text is required`);
    }
    if (ids.has(entry.id)) throw new Error(`Invalid docs search index: duplicate id ${entry.id}`);
    ids.add(entry.id);
    const hrefTitle = `${entry.href}\u0000${entry.title}`;
    if (hrefTitles.has(hrefTitle)) {
      throw new Error(
        `Invalid docs search index: duplicate href/title ${entry.href} ${entry.title}`,
      );
    }
    hrefTitles.add(hrefTitle);
    if (!entry.href.startsWith("/") || entry.href.startsWith("/__perf/")) {
      throw new Error(`Invalid docs search index: href must be public: ${entry.href}`);
    }
    const hrefParts = entry.href.split("#");
    if (hrefParts.length > 2) {
      throw new Error(`Invalid docs search index: malformed anchor in ${entry.href}`);
    }
    const [path, anchor] = hrefParts;
    const route = publicRoutes.get(path!);
    if (route === undefined) {
      throw new Error(
        `Invalid docs search index: href must target an indexed route: ${entry.href}`,
      );
    }
    if (anchor !== undefined) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(anchor)) {
        throw new Error(`Invalid docs search index: malformed anchor in ${entry.href}`);
      }
      const found =
        route.headings?.some((heading) => heading.id === anchor) === true ||
        (path === "/reference/cli" && cliAnchors.has(anchor));
      if (!found) {
        throw new Error(`Invalid docs search index: missing anchor in ${entry.href}`);
      }
    }
    if (entry.href.includes("/examples/interactions/")) {
      throw new Error(
        `Invalid docs search index: alias href is not public canonical: ${entry.href}`,
      );
    }
  }
  return entries;
}

export function generateDocsSearchProjection(entries: readonly DocsSearchEntry[]): Promise<string> {
  const source = `// Generated by bun scripts/gen-docs-search.ts — do not edit.\nimport type { DocsSearchEntry } from "../search-types.js";\n\nexport const DOCS_SEARCH_INDEX = ${JSON.stringify(entries, null, 2)} as const satisfies readonly DocsSearchEntry[];\n`;
  return formatGeneratedSource(OUTPUT_PATH, source);
}

/**
 * Search projection depends on committed routes and the example manifest
 * (static imports). dependsOn attributes check failures to the true cause;
 * write refuses to cascade in-process (module graph would keep stale bindings).
 */
export const docsSearchArtifact = defineArtifact({
  cacheCheck: true,
  path: OUTPUT_PATH,
  label: "apps/docs/src/lib/generated/search-index.ts",
  regenerateWith: "docs:search:gen",
  dependsOn: [docsRoutesArtifact, manifestArtifact],
  build: () => generateDocsSearchProjection(createDocsSearchEntries()),
});

export async function generateDocsSearch(check = false): Promise<void> {
  if (check) {
    await docsSearchArtifact.check();
    console.log("docs search index is current");
    return;
  }
  await docsSearchArtifact.write();
  console.log(`wrote ${OUTPUT_PATH}`);
}

if (import.meta.main || import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  await docsSearchArtifact.cli();
}
