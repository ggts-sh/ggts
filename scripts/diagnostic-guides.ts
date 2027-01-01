/** The Diagnostics page, built from the diagnostic catalogs. */
import { buildDiagnosticDocs, type DiagnosticDocEntry } from "./diagnostic-docs";

function entryMarkdown(entry: DiagnosticDocEntry): string {
  const { code, kind, anchors, summary, details, recipe } = entry;
  // The id of a heading comes from its text. Other ids of the entry go in braces.
  const [id, ...others] = anchors;
  const title = id!.endsWith(`-${kind}`) ? `\`${code}\` (${kind})` : `\`${code}\``;
  const old = others.length === 0 ? "" : ` {${others.map((other) => `#${other}`).join(" ")}}`;
  const example =
    recipe === undefined ? [] : [`\`\`\`${recipe.language} fragment\n${recipe.code}\n\`\`\``];
  return [`### ${title}${old}`, summary, ...details, ...example].join("\n\n");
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
options that ggts did not use as given. A hint reports a default that ggts selected, or a valid chart
that can mislead its reader.

- \`<GGPlot>\` and \`renderToSVGString()\` throw a \`PipelineError\` with a \`code\` and a \`path\`. A wrong
  date scale gives a \`SpecValidationError\`.
- \`onrender\` of \`<GGPlot>\` receives the model with its \`warnings\` and its \`advisories\`, which are the
  hints. \`ondiagnostic\` receives the codes in capital letters. Without \`ondiagnostic\`, they go to the
  console in development.
- \`gg().spec()\` throws a \`SpecValidationError\`, and \`validate()\` returns its \`errors\`. With
  \`{ lint: true }\`, \`validate()\` returns \`advisories\` too.
- \`ggts check\` and \`ggts render\` write a line of JSON to stderr for each diagnostic. The
  [exit code](/reference/cli#exit-codes) is 0 without an error.

In a production build, the message of a render is a link to this page and the values
([Error text in production](/guide/production#error-text-in-production)).

## Errors

${section(true)}

## Warnings and hints

${section(false)}
`;
}
