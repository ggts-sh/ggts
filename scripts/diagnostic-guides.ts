/** The Diagnostics page, built from the diagnostic catalogs. */
import { buildDiagnosticDocs, type DiagnosticDocEntry } from "./diagnostic-docs";

/** The ids of the sections that this page had before it had two groups. */
const ERROR_SECTIONS =
  "#validation-errors-ggts-sh-spec #render-time-errors-ggts-sh-core #cli-diagnostics-ggts #quickstart-troubleshooting";
const WARNING_SECTIONS =
  "#render-warnings #interaction-diagnostics-ggts-sh-svelte #spec-lint-advisories-ggts-sh-spec-lintspec #pipeline-heuristic-advisories-ggts-sh-core";

function entryMarkdown(entry: DiagnosticDocEntry): string {
  const { code, kind, anchors, summary, details, recipe } = entry;
  // The id of a heading comes from its text. Other ids of the entry go in braces.
  const [id, ...others] = anchors;
  const title = id!.endsWith(`-${kind}`) ? `\`${code}\` (${kind})` : `\`${code}\``;
  const old = others.length === 0 ? "" : ` {${others.map((other) => `#${other}`).join(" ")}}`;
  const example =
    recipe === undefined ? [] : [`\`\`\`${recipe.language} fragment\n${recipe.code}\n\`\`\``];
  const label = { error: "", warning: "**Warning:** ", hint: "**Hint:** " }[kind];
  return [`### ${title}${old}`, `${label}${summary}`, ...details, ...example].join("\n\n");
}

export function buildDiagnosticsMd(): string {
  const entries = buildDiagnosticDocs();
  const section = (errors: boolean): string =>
    entries
      .filter(({ kind }) => (kind === "error") === errors)
      .map((entry) => entryMarkdown(entry))
      .join("\n\n");
  return `# Diagnostics

An error stops the chart. A chart with a warning or a hint renders. A warning reports rows, values, or
options that ggts did not use as given. A hint reports a default that ggts selected, a component that
replaces an earlier one, an old prop, or a valid chart that can mislead its reader.

- \`<GGPlot>\` and \`renderToSVGString()\` throw a \`PipelineError\` with a \`code\` and a \`path\`. Wrong
  settings of a date scale give a \`SpecValidationError\`. Both expect a valid spec: call \`validate()\`
  first if the spec comes from a file or a model.
- \`onrender\` of \`<GGPlot>\` receives the model with its \`warnings\` and its \`advisories\`, which are the
  hints. \`ondiagnostic\` receives the codes in capital letters. The chart renders even when their
  \`severity\` is \`error\`. Without \`ondiagnostic\`, they go to the console in development.
- \`gg().spec()\` throws a \`SpecValidationError\`, and \`validate()\` returns its \`errors\`. With
  \`{ lint: true }\`, \`validate()\` returns \`advisories\` too.
- \`ggts check\` and \`ggts render\` write a line of JSON to stderr for each diagnostic. The
  [exit code](/reference/cli#exit-codes) is 0 without an error.

In a production build, the message of an error or a warning contains only a link to this page and the
values ([Error text in production](/guide/production#error-text-in-production)).

## Errors {${ERROR_SECTIONS}}

${section(true)}

## Warnings and hints {${WARNING_SECTIONS}}

${section(false)}
`;
}
