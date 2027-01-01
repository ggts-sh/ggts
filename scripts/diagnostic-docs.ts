/** The entries of the Diagnostics page, from the catalogs of the packages. */
import type { CompositionDiagnosticCode } from "../packages/compose/src/composition-diagnostics.js";
import { ADVISORY_CATALOG, CLI_DIAGNOSTIC_CATALOG } from "../packages/core/src/diagnostics.js";
import { PIPELINE_WARNING_CATALOG } from "../packages/core/src/diagnostics-warning-catalog.js";
import { ERROR_CATALOG } from "../packages/spec/src/error-catalog.js";
import { LINT_CATALOG } from "../packages/spec/src/lint-catalog.js";
import { PIPELINE_ERROR_CATALOG } from "../packages/spec/src/pipeline-error-catalog.js";
import type { DeprecationDiagnosticCode } from "../packages/svelte/src/lib/diagnostics/deprecation.js";
import { INTERACTION_DIAGNOSTIC_CATALOG } from "../packages/svelte/src/lib/interaction/interaction.js";

export interface DiagnosticDocEntry {
  code: string;
  /** An error stops the chart. A chart with a warning or a hint renders. */
  kind: "error" | "warning" | "hint";
  /** The ids of the heading. The first one is in the address of the entry. */
  anchors: string[];
  summary: string;
  /** The paragraphs after the summary. */
  details: string[];
  recipe?: { language: "json" | "svelte" | "sh"; code: string };
}

function slug(code: string): string {
  return code
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");
}

const CLI_FIXES: Readonly<Record<keyof typeof CLI_DIAGNOSTIC_CATALOG, string>> = {
  usage: "Run `ggts render --help`, then correct the command or the option that the message names.",
  "unreadable-input": "Check the path and the permissions of the file, or send the JSON on stdin.",
  "invalid-json": "Correct the JSON syntax.",
  "invalid-data-file": "Give `--data` a JSON object with one key for each dataset.",
  "max-marks-exceeded": "Reduce the data or raise `--max-marks`.",
  internal: "Report the command, the versions, and the text on stderr.",
};

/** The codes of two or more child components that set the same thing, and of an old prop. */
const CHILD_HINTS: Readonly<
  Record<CompositionDiagnosticCode | DeprecationDiagnosticCode, { summary: string; fix: string }>
> = {
  DUPLICATE_SCALE_CHANNEL: {
    summary: "Two or more scale children set the same channel. The last one replaces the others.",
    fix: "Keep one scale child for each channel. `ScaleColorDiscrete` and `ScaleColourContinuous` both set `color`.",
  },
  DUPLICATE_MERGE_KEY: {
    summary:
      "Two or more children set the same label, guide, or legend option. The last one replaces the others.",
    fix: "Set each label, guide, and legend option on one child.",
  },
  DUPLICATE_PLOT_LAYER: {
    summary:
      "Two or more children set the theme, the coordinates, or the facet. The last one replaces the others.",
    fix: "Keep one child for the theme, one for the coordinates, and one for the facet.",
  },
  DEPRECATED_PLOT_PROP: {
    summary: "The chart uses a prop of `GGPlot` that a later release removes.",
    fix: "Use the replacement in the `suggestions` of the diagnostic.",
  },
};

const RECIPES: Readonly<Partial<Record<string, DiagnosticDocEntry["recipe"]>>> = {
  "unknown-field": {
    language: "json",
    code: `{
  "aes": {
    "x": { "field": "weight" },
    "y": { "field": "economy" }
  }
}`,
  },
  INTERACTION_TOOL_UNAVAILABLE: {
    language: "svelte",
    code: `<GGPlot
  data={rows}
  aes={{ x: "weight", y: "economy" }}
  tool="inspect"
>
  <Inspect />
</GGPlot>`,
  },
  INTERACTION_INSPECT_X_ON_COL: {
    language: "svelte",
    code: `<GGPlot data={rows} aes={{ x: "group", y: "amount" }}>
  <GeomCol />
  <Inspect mode="exact" />
</GGPlot>`,
  },
  INTERACTION_INSPECT_AXIS_ON_VIOLIN: {
    language: "svelte",
    code: `<GGPlot data={rows} aes={{ x: "run", y: "value" }}>
  <GeomViolin />
  <Inspect mode="exact" />
</GGPlot>`,
  },
  INTERACTION_INSPECT_X_BISECTS_COL_LABELS: {
    language: "svelte",
    code: `<GGPlot data={rows} aes={{ x: "group", y: "amount" }}>
  <GeomCol />
  <GeomText aes={{ label: "label" }} dy={-8} />
  <Inspect mode="exact" />
</GGPlot>`,
  },
  INTERACTION_DUPLICATE_INSPECT_CAPABILITY: {
    language: "svelte",
    code: `<GGPlot data={rows} aes={{ x: "x", y: "y" }}>
  <GeomPoint />
  <Inspect mode="xy" />
</GGPlot>`,
  },
  "invalid-json": {
    language: "sh",
    code: `printf '%s\\n' '{"data":{"values":[{"x":1,"y":2}]},"layers":[{"geom":"point","aes":{"x":{"field":"x"},"y":{"field":"y"}}}]}' \\
  | ggts render > chart.svg`,
  },
};

interface Source {
  /** The end of the id of a code that an earlier source has too. */
  suffix: string;
  kind: DiagnosticDocEntry["kind"];
  entries: readonly { code: string; summary: string; details: string[]; oldIds?: string[] }[];
}

const withFix = ([code, { summary, fix }]: readonly [
  string,
  { summary: string; fix: string },
]) => ({
  code,
  summary,
  details: [`**Fix:** ${fix}`],
});

const interactions = Object.values(INTERACTION_DIAGNOSTIC_CATALOG).map((entry) => ({
  severity: entry.severity,
  code: entry.code,
  summary: entry.message,
  details: [
    entry.suggestions.length === 1
      ? `**Fix:** ${entry.suggestions[0]!}`
      : `**Fix:** one of these changes.\n\n${entry.suggestions.map((fix) => `- ${fix}`).join("\n")}`,
  ],
}));

const SOURCES: readonly Source[] = [
  {
    suffix: "validation",
    kind: "error",
    entries: Object.entries(ERROR_CATALOG).map((entry) => withFix(entry)),
  },
  {
    suffix: "pipeline",
    kind: "error",
    entries: Object.entries(PIPELINE_ERROR_CATALOG).map((entry) => withFix(entry)),
  },
  {
    suffix: "warning",
    kind: "warning",
    entries: Object.entries(PIPELINE_WARNING_CATALOG).map(([code, { summary }]) => ({
      code,
      summary,
      details: [],
    })),
  },
  {
    suffix: "interaction",
    kind: "warning",
    entries: interactions.filter(({ severity }) => severity !== "advisory"),
  },
  {
    suffix: "interaction",
    kind: "hint",
    entries: interactions.filter(({ severity }) => severity === "advisory"),
  },
  {
    suffix: "cli",
    kind: "error",
    entries: Object.entries(CLI_DIAGNOSTIC_CATALOG).map(([code, { summary }]) =>
      withFix([code, { summary, fix: CLI_FIXES[code as keyof typeof CLI_FIXES] }]),
    ),
  },
  {
    suffix: "child",
    kind: "hint",
    entries: Object.entries(CHILD_HINTS).map((entry) => withFix(entry)),
  },
  {
    suffix: "default",
    kind: "hint",
    entries: Object.entries(ADVISORY_CATALOG).map(([code, { summary }]) => ({
      code,
      summary,
      details: [],
    })),
  },
  {
    suffix: "lint",
    kind: "hint",
    entries: Object.entries(LINT_CATALOG).map(([code, { summary, rationale, needs }]) => ({
      code,
      summary,
      details: [rationale],
      oldIds: [`${slug(code)}-needs-${needs}`],
    })),
  },
];

/**
 * One entry for each code that stops a chart, and one for each code that does not, by code.
 * A code can be in both groups: `palette-exhausted` is an error or a warning.
 */
export function buildDiagnosticDocs(): DiagnosticDocEntry[] {
  const seen = new Set<string>();
  const docs = new Map<string, DiagnosticDocEntry>();
  for (const { suffix, kind, entries } of SOURCES) {
    for (const { code, summary, details, oldIds = [] } of entries) {
      const anchor = seen.has(code) ? `${slug(code)}-${suffix}` : slug(code);
      seen.add(code);
      const key = `${code} ${String(kind === "error")}`;
      const same = docs.get(key);
      if (same === undefined) {
        const recipe = RECIPES[code];
        docs.set(key, {
          code,
          kind,
          anchors: [anchor, ...oldIds],
          summary,
          details,
          ...(recipe !== undefined && { recipe }),
        });
        continue;
      }
      same.anchors.push(anchor, ...oldIds);
      if (same.summary !== summary) same.details = [...same.details, summary, ...details];
    }
  }
  return [...docs.values()].toSorted((left, right) => left.code.localeCompare(right.code));
}
