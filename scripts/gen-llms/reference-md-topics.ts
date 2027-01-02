/** Topic Reference Markdown builders (facets, themes, palettes, interactions, cli, schema, labs, axes, labels). */
import { CURRENT_EDITION } from "@ggts-sh/spec";

import {
  FACET_FIELD,
  FACET_GRID,
  FACET_STRIP,
  FACET_WRAP,
  type FacetOption,
} from "../../apps/docs/src/lib/catalog/facets.js";
import { INTERACTION_REFERENCE_INDEX } from "../../apps/docs/src/lib/catalog/interaction-index.js";
import {
  CATEGORICAL_SCHEME_REFS,
  PALETTE_HELPER_GROUPS,
  SEQUENTIAL_SCHEME_REFS,
} from "../../apps/docs/src/lib/catalog/palette-reference.js";
import { LABS_SPEC, SCHEMA_SPEC } from "../../apps/docs/src/lib/catalog/spec-examples.js";
import {
  THEME_COLOR_ROLES,
  THEME_SHELLS,
  THEME_TYPE_AND_GEOMETRY_ROLES,
} from "../../apps/docs/src/lib/catalog/theme-reference.js";
import { CLI_REFERENCE_OPTIONS } from "../cli-docs.js";
import { escapeMarkdownCell } from "./reference-md-detail.js";

function facetTable(rows: readonly FacetOption[]): string[] {
  return [
    "| Name | Value | Default | Effect |",
    "| --- | --- | --- | --- |",
    ...rows.map(
      (row) =>
        `| \`${escapeMarkdownCell(row.name)}\` | \`${escapeMarkdownCell(row.value)}\` | ${row.fallback === undefined ? "—" : `\`${escapeMarkdownCell(row.fallback)}\``} | ${escapeMarkdownCell(row.description)} |`,
    ),
  ];
}

export function buildFacetsMd(): string {
  const codes = [
    "facet-form-missing",
    "facet-form-ambiguous",
    "facet-ncol-without-wrap",
    "facet-space-without-grid",
    "coord-fixed-free-scales",
    "facet-levels-missing",
    "facet-levels-unknown",
    "facet-grid-too-tall",
  ];
  return [
    "# Facets",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "A facet splits rows into panels by field value. ggts computes stats and positions inside each panel. See [Facets and coordinates](/guide/facets-coordinates.md).",
    "",
    "## FacetWrap",
    "",
    ...facetTable(FACET_WRAP),
    "",
    "## FacetGrid",
    "",
    ...facetTable(FACET_GRID),
    "",
    "## Field",
    "",
    "A field is a column name string in React/Svelte/TypeScript or `{ field, levels?, labels? }`. PortableSpec JSON accepts only the object form.",
    "",
    ...facetTable(FACET_FIELD),
    "",
    "## Strip",
    "",
    ...facetTable(FACET_STRIP),
    "",
    "## Diagnostics",
    "",
    ...codes.map((code) => `- [\`${code}\`](/guide/errors.md#${code})`),
  ].join("\n");
}

export function buildThemesMd(): string {
  return [
    "# Themes",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "Themes style paper, ink, axes, type, and interaction chrome. Use one theme child per `<GGPlot>` (later child replaces earlier child). Data series colors come from [Palettes](/reference/palettes.md).",
    "",
    "## Components",
    "",
    "| PortableSpec name | Component | Notes |",
    "| --- | --- | --- |",
    "| `(dynamic)` | `Theme` | Escape hatch: `name` + role overrides |",
    ...THEME_SHELLS.map(
      (shell) =>
        `| \`${shell.name}\` | \`${shell.component}\` | ${shell.aliasOf === undefined ? "Named base" : `Alias of \`${shell.aliasOf}\``} |`,
    ),
    "",
    "## Color and interaction roles",
    "",
    "| Prop | Kind | Affects | CSS |",
    "| --- | --- | --- | --- |",
    ...THEME_COLOR_ROLES.map(
      (role) =>
        `| \`${role.name}\` | ${role.kind} | ${escapeMarkdownCell(role.affects)} | \`${escapeMarkdownCell(role.css)}\` |`,
    ),
    "",
    "## Type and geometry roles",
    "",
    "| Prop | Kind | Affects |",
    "| --- | --- | --- |",
    ...THEME_TYPE_AND_GEOMETRY_ROLES.map(
      (role) => `| \`${role.name}\` | ${role.kind} | ${escapeMarkdownCell(role.affects)} |`,
    ),
  ].join("\n");
}

export function buildPalettesMd(): string {
  return [
    "# Palettes",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "Named color schemes are scale inputs, not themes. Pass `scheme` to a color or fill scale. Mismatched families fail validation with `scale-scheme-type`.",
    "",
    "## Scale helpers",
    "",
    ...PALETTE_HELPER_GROUPS.flatMap((group) => [
      `### ${group.title}`,
      "",
      group.summary,
      "",
      group.shells.map((shell) => `\`${shell}\``).join(", "),
      "",
    ]),
    "## Categorical schemes",
    "",
    "Default when unset: `observable10`.",
    "",
    "| Scheme | Primary helpers | Notes |",
    "| --- | --- | --- |",
    ...CATEGORICAL_SCHEME_REFS.map(
      (entry) =>
        `| \`${entry.name}\` | ${entry.helpers.map((h) => `\`${h}\``).join(", ")} | ${escapeMarkdownCell(entry.notes ?? "—")} |`,
    ),
    "",
    "## Sequential schemes",
    "",
    "| Scheme | Primary helpers | Notes |",
    "| --- | --- | --- |",
    ...SEQUENTIAL_SCHEME_REFS.map(
      (entry) =>
        `| \`${entry.name}\` | ${entry.helpers.map((h) => `\`${h}\``).join(", ")} | ${escapeMarkdownCell(entry.notes ?? "—")} |`,
    ),
  ].join("\n");
}

export function buildInteractionsMd(): string {
  return [
    "# Interactions",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "Host interaction capabilities are opt-in props and children on `<GGPlot>` (outside `PortableSpec` JSON). Full event and diagnostic contracts live in [Interaction reference](/guide/interaction-reference.md).",
    "",
    "| Capability | Summary | Guide |",
    "| --- | --- | --- |",
    ...INTERACTION_REFERENCE_INDEX.map((entry) => {
      const href = entry.href.replace(
        "/guide/interaction-reference",
        "/guide/interaction-reference.md",
      );
      return `| ${escapeMarkdownCell(entry.name)} | ${escapeMarkdownCell(entry.summary)} | [${entry.id}](${href}) |`;
    }),
  ].join("\n");
}

export function buildCliMd(): string {
  return [
    "# Command-line reference",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "`ggts check` validates a `PortableSpec` JSON file or stdin and prints JSON-line diagnostics on stderr. `ggts render` runs the same checks and writes SVG to stdout.",
    "",
    "## Install",
    "",
    "Install `@ggts-sh/cli` and `@ggts-sh/skill` as exact local dev dependencies so the CLI and skill stay at the same version:",
    "",
    "```sh",
    "bun add --dev --exact @ggts-sh/cli @ggts-sh/skill",
    "npm install --save-dev --save-exact @ggts-sh/cli @ggts-sh/skill",
    "pnpm add --save-dev --save-exact @ggts-sh/cli @ggts-sh/skill",
    "```",
    "",
    "## Options",
    "",
    "| Flag | Value | Description | Aliases | Detail |",
    "| --- | --- | --- | --- | --- |",
    ...CLI_REFERENCE_OPTIONS.map(
      (opt) =>
        `| \`${escapeMarkdownCell(opt.flag)}\` | ${opt.value === "" ? "—" : `\`${escapeMarkdownCell(opt.value)}\``} | ${escapeMarkdownCell(opt.description)} | ${opt.aliases.length === 0 ? "—" : opt.aliases.join(", ")} | ${opt.detail === undefined ? "—" : `\`${escapeMarkdownCell(opt.detail)}\``} |`,
    ),
    "",
    "## Exit codes",
    "",
    "- `0`: no errors",
    "- `1`: valid spec, render failed",
    "- `2`: invalid option, missing file, or invalid JSON",
    "- `3`: invalid spec",
    "",
    "See [Diagnostics](/guide/errors.md) for every code.",
  ].join("\n");
}

export function buildSchemaMd(): string {
  return [
    "# Schema & editions",
    "",
    "> Reference: [JSON Schema v1](/schema/v1.json) | [CLI](/reference/cli.md) | [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "## Schema",
    "",
    "[/schema/v1.json](/schema/v1.json) (`@ggts-sh/spec/schema/v1.json`) is the JSON Schema of a `PortableSpec`. Use it with `$schema` for editor completion, with `validate()` for runtime checks, or with constrained decoding for agents.",
    "",
    "```json",
    SCHEMA_SPEC,
    "```",
    "",
    "## Editions",
    "",
    `The \`edition\` field fixes defaults for built-in themes, the default palette, and the default ramp. \`gg().spec()\` and \`normalize()\` stamp \`edition: ${String(CURRENT_EDITION)}\`. Unknown editions fall back to the latest defaults and emit [\`unknown-edition\`](/guide/errors.md#unknown-edition).`,
  ].join("\n");
}

export function buildLabsMd(): string {
  const props = [
    ["title", "Plot title above the panel."],
    ["subtitle", "Subtitle under the title."],
    ["caption", "Source credit or required legal note."],
    ["x", "X axis title (defaults to humanized field name)."],
    ["y", "Y axis title (defaults to humanized field name)."],
    ["color", "Color legend title."],
    ["fill", "Fill legend title."],
    ["size", "Size legend title."],
    ["linewidth", "Linewidth legend title."],
    ["alpha", "Alpha legend title."],
    ["shape", "Shape legend title."],
    ["linetype", "Linetype legend title."],
  ];
  return [
    "# Labs",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "`Labs` sets plot title, subtitle, caption, and axis or legend titles. It uses keyed merge; duplicate keys emit `DUPLICATE_MERGE_KEY` and the later value wins.",
    "",
    "## Props",
    "",
    "| Prop | Description |",
    "| --- | --- |",
    ...props.map(([name, desc]) => `| \`${name}\` | ${desc} |`),
    "",
    "## PortableSpec JSON",
    "",
    "```json",
    LABS_SPEC,
    "```",
  ].join("\n");
}

export function buildAxesMd(): string {
  return [
    "# Axes and ticks",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "- **Labs** ([Labs](/reference/labs.md)): axis titles.",
    "- **Scales** ([Scales](/reference/scales.md)): `breaks`, `minorBreaks`, `labels`, `locale`, `dateBreaks`, `dateLabels`, and band-axis `guide` (`mode`: `auto` | `single` | `wrap` | `rotate` | `off`, `angle`, `wrap`).",
    "- **GuideAxis** ([GuideAxis](/reference/guides/axis.md)): `channel` (`x` | `y`), `title`, `showTicks`, `showLabels`, `collision` (`auto` | `preserve` | `ellipsis`), and bounded `theme` overrides.",
    "- **Theme** ([Theme](/reference/themes.md)): grid color, width, dasharray, `gridX`, and `gridY`.",
    "",
    "Top-level guide entries override scale-local guides on the same channel. Duplicate guide keys emit `DUPLICATE_MERGE_KEY`.",
  ].join("\n");
}

export function buildLabelsMd(): string {
  return [
    "# Labels",
    "",
    "> Reference: [Reference](/reference.md) | [llms.txt](/llms.txt).",
    "",
    "Three surfaces control labels in ggts:",
    "",
    "- **Plot chrome** ([Labs](/reference/labs.md)): title, subtitle, caption, and axis or legend titles.",
    "- **Tick labels** ([Axes](/reference/axes.md)): scale `breaks`, `labels`, `dateLabels`, and `GuideAxis` collision policies.",
    "- **Data labels**: [GeomText](/reference/geoms/text.md), [GeomLabel](/reference/geoms/label.md), [GeomSfText](/reference/geoms/sf_text.md), and [GeomSfLabel](/reference/geoms/sf_label.md) placed at `aes.label`.",
    "",
    "`GeomText` and `GeomLabel` warn with `text-label-overlap` when boxes collide in the same layer and panel. Set `checkOverlap` to `true` to drop colliding later labels in draw order. SF label variants do not accept `checkOverlap`.",
  ].join("\n");
}
