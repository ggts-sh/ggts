/** Per-item Markdown reference builders for geoms, stats, positions, scales, guides, and coords. */
import {
  COORD_REFERENCE,
  KNOWN_COORD_TYPES,
  type CoordTypeName,
} from "../../packages/spec/src/coord-reference.js";
import { GEOM_REFERENCE } from "../../packages/spec/src/geom-reference.js";
import {
  GUIDE_REFERENCE,
  KNOWN_GUIDE_TYPES,
  type GuideTypeName,
} from "../../packages/spec/src/guide-reference.js";
import { POSITION_REFERENCE } from "../../packages/spec/src/position-reference.js";
import { SCALE_REFERENCE, knownScaleSlugs } from "../../packages/spec/src/scale-reference.js";
import {
  KNOWN_GEOMS,
  KNOWN_POSITIONS,
  KNOWN_STATS,
  type GeomName,
  type PositionName,
  type StatName,
} from "../../packages/spec/src/schema-catalog.js";
import { STAT_REFERENCE } from "../../packages/spec/src/stat-reference.js";
import { absoluteMarkdownLinks } from "../gen-llms.js";

const GEOM_SET = new Set<string>(KNOWN_GEOMS);
const STAT_SET = new Set<string>(KNOWN_STATS);
const POSITION_SET = new Set<string>(KNOWN_POSITIONS);
const SCALE_SET = new Set<string>(knownScaleSlugs());
const GUIDE_SET = new Set<string>(KNOWN_GUIDE_TYPES);
const COORD_SET = new Set<string>(KNOWN_COORD_TYPES);

export type ReferenceDetailSection =
  | "geoms"
  | "stats"
  | "positions"
  | "scales"
  | "guides"
  | "coords";

export interface ReferenceDetailEntry {
  readonly section: ReferenceDetailSection;
  readonly name: string;
}

export function escapeMarkdownCell(value: string): string {
  return value.replaceAll("\n", " ").replaceAll("|", "\\|");
}

function paramTable(
  params: readonly {
    readonly name: string;
    readonly typeSummary: string;
    readonly required: boolean;
    readonly description: string;
  }[],
): string[] {
  if (params.length === 0) return ["None."];
  return [
    "| Name | Type | Required | Description |",
    "| --- | --- | --- | --- |",
    ...params.map(
      (param) =>
        `| \`${escapeMarkdownCell(param.name)}\` | \`${escapeMarkdownCell(param.typeSummary)}\` | ${param.required ? "yes" : "no"} | ${escapeMarkdownCell(param.description)} |`,
    ),
  ];
}

function geomLinks(geoms: readonly GeomName[]): string {
  return geoms.length === 0
    ? "None."
    : geoms.map((geom) => `[${geom}](/reference/geoms/${geom}.md)`).join(", ");
}

function buildGeomDetail(name: GeomName): string {
  const entry = GEOM_REFERENCE[name];
  const lines = [
    `# ${entry.component}`,
    "",
    "> Reference: [Geoms](/reference/geoms.md) | [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    entry.summary,
    "",
    "## Defaults",
    "",
    `- JSON geom: \`${entry.name}\``,
    `- Default stat: [\`${entry.defaultStat}\`](/reference/stats/${entry.defaultStat}.md)`,
    `- Default position: [\`${entry.defaultPosition}\`](/reference/positions/${entry.defaultPosition}.md)`,
    `- Params type: \`${entry.paramsType}\``,
  ];
  if (entry.aliasOf !== undefined) {
    lines.push(
      "",
      "## Alias",
      "",
      `Normalizes to [\`${entry.aliasOf}\`](/reference/geoms/${entry.aliasOf}.md).`,
    );
  }
  lines.push(
    "",
    "## Params",
    "",
    ...paramTable(entry.params),
    "",
    "## Allowed stats",
    "",
    entry.allowedStats.map((stat) => `[${stat}](/reference/stats/${stat}.md)`).join(", "),
    "",
    "## Allowed positions",
    "",
    entry.allowedPositions
      .map((position) => `[${position}](/reference/positions/${position}.md)`)
      .join(", "),
  );
  return lines.join("\n");
}

function buildStatDetail(name: StatName): string {
  const entry = STAT_REFERENCE[name];
  return [
    `# stat ${entry.name}`,
    "",
    "> Reference: [Stats](/reference/stats.md) | [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    entry.summary,
    "",
    "## Generated columns (after_stat)",
    "",
    entry.generatedColumns.length === 0
      ? "None."
      : entry.generatedColumns.map((col) => `\`${col}\``).join(", "),
    "",
    "## Default for geoms",
    "",
    geomLinks(entry.defaultForGeoms),
    "",
    "## Compatible geoms",
    "",
    geomLinks(entry.compatibleGeoms),
  ].join("\n");
}

function buildPositionDetail(name: PositionName): string {
  const entry = POSITION_REFERENCE[name];
  return [
    `# position ${entry.name}`,
    "",
    "> Reference: [Positions](/reference/positions.md) | [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    entry.summary,
    "",
    "## positionParams",
    "",
    ...paramTable(entry.params),
    "",
    "## Default for geoms",
    "",
    geomLinks(entry.defaultForGeoms),
    "",
    "## Compatible geoms",
    "",
    geomLinks(entry.compatibleGeoms),
  ].join("\n");
}

function buildScaleDetail(slug: string): string | undefined {
  const entry = SCALE_REFERENCE[slug];
  if (entry === undefined) return undefined;
  const lines = [
    `# ${entry.component}`,
    "",
    "> Reference: [Scales](/reference/scales.md) | [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    entry.summary,
    "",
    "## Defaults",
    "",
    `- Helper: \`${entry.helper}\``,
    `- Family: \`${entry.family}\``,
    `- Aesthetics: ${entry.aesthetics.map((a) => `\`${a}\``).join(", ")}`,
    `- Scale type: \`${entry.scaleType}\``,
    `- Options type: \`${entry.optionsType}\``,
  ];
  if (entry.transform !== undefined) lines.push(`- Transform: \`${entry.transform}\``);
  if (entry.temporalKind !== undefined) lines.push(`- Temporal kind: \`${entry.temporalKind}\``);
  if (entry.aliasOf !== undefined) {
    lines.push(
      "",
      "## Alias",
      "",
      `Alias of [${SCALE_REFERENCE[entry.aliasOf]?.component ?? entry.aliasOf}](/reference/scales/${entry.aliasOf}.md).`,
    );
  }
  if (entry.alsoExportedAs.length > 0) {
    lines.push(
      "",
      "## Also exported as",
      "",
      entry.alsoExportedAs.map((alias) => `\`${alias}\``).join(", "),
    );
  }
  lines.push("", "## Params", "", ...paramTable(entry.params), "", "## Guide", "", entry.guide);
  return lines.join("\n");
}

function buildGuideDetail(name: GuideTypeName): string {
  const entry = GUIDE_REFERENCE[name];
  return [
    `# ${entry.component}`,
    "",
    "> Reference: [Guides](/reference/guides.md) | [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    entry.summary,
    "",
    `- Type: \`${entry.typeLiteral}\``,
    `- Helper: \`${entry.helper}\` (alias: \`${entry.helperAlias}\`)`,
    `- Schema type: \`${entry.schemaType}\``,
    "",
    "## Channels",
    "",
    entry.channels.map((channel) => `\`${channel}\``).join(", "),
    "",
    "## Props",
    "",
    ...paramTable(entry.params),
  ].join("\n");
}

function buildCoordDetail(name: CoordTypeName): string {
  const entry = COORD_REFERENCE[name];
  const lines = [
    `# ${entry.component}`,
    "",
    "> Reference: [Coords](/reference/coords.md) | [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    entry.summary,
    "",
    `- Type: \`${entry.typeLiteral}\``,
    `- Schema type: \`${entry.schemaType}\``,
  ];
  if (entry.helper !== "") {
    const alias = entry.helperAlias === "" ? "" : ` (alias: \`${entry.helperAlias}\`)`;
    lines.push(`- Helper: \`${entry.helper}\`${alias}`);
  }
  if (entry.builderMethods.length > 0) {
    lines.push(`- Builder methods: ${entry.builderMethods.map((m) => `\`${m}\``).join(", ")}`);
  }
  if (entry.alsoExportedAs.length > 0) {
    lines.push(`- Also exported as: ${entry.alsoExportedAs.map((a) => `\`${a}\``).join(", ")}`);
  }
  lines.push("", "## Props", "", ...paramTable(entry.params));
  if (entry.axisParams.length > 0) {
    lines.push("", "## Axis options", "", ...paramTable(entry.axisParams));
  }
  return lines.join("\n");
}

const DETAIL_SECTIONS: Readonly<
  Record<
    ReferenceDetailSection,
    {
      readonly names: () => readonly string[];
      readonly build: (name: string) => string | undefined;
    }
  >
> = {
  geoms: {
    names: () => KNOWN_GEOMS,
    build: (name) => (GEOM_SET.has(name) ? buildGeomDetail(name as GeomName) : undefined),
  },
  stats: {
    names: () => KNOWN_STATS,
    build: (name) => (STAT_SET.has(name) ? buildStatDetail(name as StatName) : undefined),
  },
  positions: {
    names: () => KNOWN_POSITIONS,
    build: (name) =>
      POSITION_SET.has(name) ? buildPositionDetail(name as PositionName) : undefined,
  },
  scales: {
    names: () => knownScaleSlugs(),
    build: (name) => (SCALE_SET.has(name) ? buildScaleDetail(name) : undefined),
  },
  guides: {
    names: () => KNOWN_GUIDE_TYPES,
    build: (name) => (GUIDE_SET.has(name) ? buildGuideDetail(name as GuideTypeName) : undefined),
  },
  coords: {
    names: () => KNOWN_COORD_TYPES,
    build: (name) => (COORD_SET.has(name) ? buildCoordDetail(name as CoordTypeName) : undefined),
  },
};

export function referenceDetailEntries(): ReferenceDetailEntry[] {
  return (Object.keys(DETAIL_SECTIONS) as ReferenceDetailSection[]).flatMap((section) =>
    DETAIL_SECTIONS[section].names().map((name) => ({ section, name })),
  );
}

export function buildReferenceDetailMarkdown(
  section: string,
  name: string,
  canonicalBase: string,
): string | undefined {
  if (!Object.hasOwn(DETAIL_SECTIONS, section)) return undefined;
  const body = DETAIL_SECTIONS[section as ReferenceDetailSection].build(name);
  return body === undefined ? undefined : absoluteMarkdownLinks(`${body}\n`, canonicalBase);
}
