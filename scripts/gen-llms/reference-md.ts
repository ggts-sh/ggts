/** Markdown endpoints for `/reference.md`, `/reference/<section>.md`, and detail pages. */
import { NAVIGATION } from "../../apps/docs/src/lib/catalog/navigation.js";
import { coordReferenceList } from "../../packages/spec/src/coord-reference.js";
import { SHARED_LAYER_PROPS, geomReferenceList } from "../../packages/spec/src/geom-reference.js";
import { guideReferenceList } from "../../packages/spec/src/guide-reference.js";
import { positionReferenceList } from "../../packages/spec/src/position-reference.js";
import {
  SCALE_FAMILY_LABELS,
  scaleReferenceByFamily,
  type ScaleFamily,
} from "../../packages/spec/src/scale-reference.js";
import { statReferenceList } from "../../packages/spec/src/stat-reference.js";
import { absoluteMarkdownLinks } from "../gen-llms.js";
import {
  buildReferenceDetailMarkdown,
  escapeMarkdownCell,
  referenceDetailEntries,
  type ReferenceDetailSection,
} from "./reference-md-detail.js";
import {
  buildAxesMd,
  buildCliMd,
  buildFacetsMd,
  buildInteractionsMd,
  buildLabelsMd,
  buildLabsMd,
  buildPalettesMd,
  buildSchemaMd,
  buildThemesMd,
} from "./reference-md-topics.js";

export { buildReferenceDetailMarkdown, referenceDetailEntries, type ReferenceDetailSection };

export const REFERENCE_SECTION_SLUGS = [
  "geoms",
  "stats",
  "positions",
  "scales",
  "guides",
  "axes",
  "labels",
  "labs",
  "facets",
  "coords",
  "themes",
  "palettes",
  "interactions",
  "cli",
  "schema",
] as const;

type ReferenceSectionSlug = (typeof REFERENCE_SECTION_SLUGS)[number];

export function buildReferenceIndexMarkdown(canonicalBase: string): string {
  const lines = [
    "# Reference",
    "",
    "> Index: [llms.txt](/llms.txt).",
    "",
    ...NAVIGATION.reference.flatMap((group) => [
      `## ${group.heading}`,
      "",
      ...group.entries.map((entry) => `- [${entry.label}](${entry.path}.md)`),
      "",
    ]),
  ];
  return absoluteMarkdownLinks(lines.join("\n"), canonicalBase);
}

function buildGeomsMd(): string {
  return [
    "# Geoms",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "## All geoms",
    "",
    "| Component | JSON geom | Default stat | Default position | Summary |",
    "| --- | --- | --- | --- | --- |",
    ...geomReferenceList().map(
      (entry) =>
        `| [\`${entry.component}\`](/reference/geoms/${entry.slug}.md) | \`${entry.name}\` | \`${entry.defaultStat}\` | \`${entry.defaultPosition}\` | ${escapeMarkdownCell(entry.summary)} |`,
    ),
    "",
    "## Shared layer props",
    "",
    "| Prop | Type | Description |",
    "| --- | --- | --- |",
    ...SHARED_LAYER_PROPS.map(
      (prop) =>
        `| \`${prop.name}\` | \`${escapeMarkdownCell(prop.typeSummary)}\` | ${escapeMarkdownCell(prop.description)} |`,
    ),
  ].join("\n");
}

function buildStatsMd(): string {
  return [
    "# Stats",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "| Stat | Generated columns | Default for geoms | Summary |",
    "| --- | --- | --- | --- |",
    ...statReferenceList().map(
      (entry) =>
        `| [\`${entry.name}\`](/reference/stats/${entry.slug}.md) | ${entry.generatedColumns.length === 0 ? "—" : entry.generatedColumns.map((c) => `\`${c}\``).join(", ")} | ${entry.defaultForGeoms.length === 0 ? "—" : entry.defaultForGeoms.join(", ")} | ${escapeMarkdownCell(entry.summary)} |`,
    ),
  ].join("\n");
}

function buildPositionsMd(): string {
  return [
    "# Positions",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "| Position | Default for geoms | Summary |",
    "| --- | --- | --- |",
    ...positionReferenceList().map(
      (entry) =>
        `| [\`${entry.name}\`](/reference/positions/${entry.slug}.md) | ${entry.defaultForGeoms.length === 0 ? "—" : entry.defaultForGeoms.join(", ")} | ${escapeMarkdownCell(entry.summary)} |`,
    ),
  ].join("\n");
}

function buildScalesMd(): string {
  const byFamily = scaleReferenceByFamily();
  const families = Object.keys(SCALE_FAMILY_LABELS) as ScaleFamily[];
  return [
    "# Scales",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    ...families.flatMap((family) => [
      `## ${SCALE_FAMILY_LABELS[family]}`,
      "",
      "| Component | Helper | Scale type | Summary |",
      "| --- | --- | --- | --- |",
      ...byFamily[family].map(
        (entry) =>
          `| [\`${entry.component}\`](/reference/scales/${entry.slug}.md) | \`${entry.helper}\` | \`${entry.scaleType}\` | ${escapeMarkdownCell(entry.summary)} |`,
      ),
      "",
    ]),
  ].join("\n");
}

function buildGuidesMd(): string {
  return [
    "# Guides and legends",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "| Component | Type | Helper | Channels | Summary |",
    "| --- | --- | --- | --- | --- |",
    ...guideReferenceList().map(
      (entry) =>
        `| [\`${entry.component}\`](/reference/guides/${entry.slug}.md) | \`${entry.typeLiteral}\` | \`${entry.helper}\` | ${entry.channels.join(", ")} | ${escapeMarkdownCell(entry.summary)} |`,
    ),
  ].join("\n");
}

function buildCoordsMd(): string {
  return [
    "# Coords",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "| Component | Type | Helper | Summary |",
    "| --- | --- | --- | --- |",
    ...coordReferenceList().map(
      (entry) =>
        `| [\`${entry.component}\`](/reference/coords/${entry.slug}.md) | \`${entry.typeLiteral}\` | ${entry.helper === "" ? "—" : `\`${entry.helper}\``} | ${escapeMarkdownCell(entry.summary)} |`,
    ),
  ].join("\n");
}

const SECTION_BUILDERS: Readonly<Record<ReferenceSectionSlug, () => string>> = {
  geoms: buildGeomsMd,
  stats: buildStatsMd,
  positions: buildPositionsMd,
  scales: buildScalesMd,
  guides: buildGuidesMd,
  axes: buildAxesMd,
  labels: buildLabelsMd,
  labs: buildLabsMd,
  facets: buildFacetsMd,
  coords: buildCoordsMd,
  themes: buildThemesMd,
  palettes: buildPalettesMd,
  interactions: buildInteractionsMd,
  cli: buildCliMd,
  schema: buildSchemaMd,
};

export function buildReferenceSectionMarkdown(
  slug: string,
  canonicalBase: string,
): string | undefined {
  if (!Object.hasOwn(SECTION_BUILDERS, slug)) return undefined;
  return absoluteMarkdownLinks(
    `${SECTION_BUILDERS[slug as ReferenceSectionSlug]()}\n`,
    canonicalBase,
  );
}
