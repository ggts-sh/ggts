/**
 * Typechecks the React, Svelte, and TypeScript snippets of the guide pages, the
 * homepage, and the Themes page against the built packages.
 *
 * A `complete` snippet must compile as the reader sees it. A `fragment` can
 * leave out its imports and the declaration of its data: this script adds the
 * import of each component and helper that the fragment uses, and `PRELUDE`
 * declares the data. Any other unknown name is an error.
 *
 * The Worker of the agent guide has its own project: Wrangler reads the
 * configuration of the guide and writes the types for it.
 *
 * The notes for 0.x (`upgrading.md`) show old code, so they are not here.
 * `migration-fixtures.test.ts` checks its Svelte blocks.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";

import * as spec from "@ggts-sh/spec";

import { paletteUsage, type PaletteRow } from "../apps/docs/src/lib/catalog/palette-chooser.ts";
import { SEQUENTIAL_RAMP_ROWS } from "../apps/docs/src/lib/catalog/sequential-ramps.ts";
import { CATEGORICAL_PALETTES } from "../apps/docs/src/lib/catalog/themes.ts";
import { themeSnippets } from "../apps/docs/src/lib/theme-specimens/snippets.ts";
import { codeBlocks } from "./guide-code-contract.ts";
import { GUIDE_PAGES, guideMarkdown } from "./guide-files.ts";

interface Snippet {
  /** The page, and the position or the language of the snippet. */
  name: string;
  language: string;
  source: string;
  complete: boolean;
}

/** `examples` depends on every package that a snippet can import. */
const EXAMPLES_DIR = join(import.meta.dir, "..", "examples");
const OUT_DIR = join(EXAMPLES_DIR, ".guide-snippets");

const ROWS = "Record<string, string | number>[]";
/** The type of each value that a fragment can use without a declaration. */
const PRELUDE = {
  data: ROWS,
  rows: ROWS,
  cars: ROWS,
  suvs: ROWS,
  mpg: ROWS,
  grid: ROWS,
  scatter: ROWS,
  regions: ROWS,
  sales: ROWS,
  rates: ROWS,
  fortified: ROWS,
  spec: 'import("@ggts-sh/spec").PortableSpec',
  selectedKeys: "readonly PropertyKey[]",
  selectedDomain: "unknown",
};
type PreludeName = keyof typeof PRELUDE;

/** Snippets with a type error. The run fails if the typecheck accepts one. */
const CONTROLS: readonly Snippet[] = [
  {
    name: "control-props",
    language: "svelte",
    source: '<GeomPoint alpha="wide" />',
    complete: false,
  },
  {
    name: "control-component",
    language: "svelte",
    source: "<GeomNoSuchMark />",
    complete: false,
  },
  {
    name: "control-ts",
    language: "ts",
    source: "gg(rows, aes({ x: 1 })).spec();",
    complete: false,
  },
  {
    name: "control-complete",
    language: "ts",
    source: 'import { gg } from "@ggts-sh/spec";\ngg(rows).spec();',
    complete: true,
  },
  {
    name: "control-fragment-tsx",
    language: "tsx",
    source: 'export const chart = <GGPlot data={rows}><FacetWrap by="class" /></GGPlot>;',
    complete: false,
  },
  {
    name: "control-tsx",
    language: "tsx",
    source: 'import { GGPlot } from "@ggts-sh/react";\nexport const chart = <GGPlot spec={1} />;',
    complete: true,
  },
];

/** The TypeScript code of this guide is a Worker, and `checkWorker` compiles it. */
const WORKER_GUIDE = "agents";

function guideSnippets(): Snippet[] {
  return GUIDE_PAGES.filter((page) => page.slug !== "upgrading").flatMap((page) =>
    codeBlocks(page.markdown).flatMap(({ language, source, classification }, index) =>
      ["ts", "tsx", "svelte"].includes(language) &&
      !(page.slug === WORKER_GUIDE && language === "ts")
        ? [
            {
              name: `${page.slug}-${String(index + 1)}`,
              language,
              source,
              complete: classification === "complete",
            },
          ]
        : [],
    ),
  );
}

/**
 * The ggts column of each table in the ggplot2 guide. A cell is a child of
 * `<GGPlot>` or its `aes` prop, and it must compile in React and in Svelte.
 */
function ggplot2TableSnippets(): Snippet[] {
  const cells = [
    ...guideMarkdown("coming-from-ggplot2").matchAll(/^\|.*\| `((?:<|aes=).*)`\s*\|$/gm),
  ].map((match) => match[1]!);
  if (cells.length === 0) throw new Error("The ggplot2 guide has no table cell with ggts code");
  return cells.flatMap((cell, index) => {
    const chart = cell.startsWith("aes=")
      ? `<GGPlot data={rows} ${cell}><GeomPoint /></GGPlot>`
      : `<GGPlot data={rows}>${cell}</GGPlot>`;
    const name = `ggplot2-table-${String(index + 1)}`;
    return [
      { name: `${name}-svelte`, language: "svelte", source: chart, complete: false },
      {
        name: `${name}-tsx`,
        language: "tsx",
        source: `export const chart = ${chart};`,
        complete: false,
      },
    ];
  });
}

/** The chart that the homepage shows in each language. */
function homeSnippets(): Snippet[] {
  const dir = join(import.meta.dir, "../apps/docs/src/lib/home/transfer");
  return readdirSync(dir)
    .filter((file) => /\.(?:ts|tsx|svelte)$/.test(file))
    .map((file) => {
      const language = extname(file).slice(1);
      return {
        name: `home-${language}`,
        language,
        source: readFileSync(join(dir, file), "utf8"),
        complete: true,
      };
    });
}

/** The code that the Themes page shows for a theme. The other themes change two names in it. */
function themePageSnippets(): Snippet[] {
  return themeSnippets("economist", "economist").map(({ language, code }) => ({
    name: `themes-${language}`,
    language,
    source: code,
    complete: true,
  }));
}

/** The scale of each palette and ramp on the Palettes pages, in both directions. */
function palettePageSnippets(): Snippet[] {
  const rows: PaletteRow[] = [...CATEGORICAL_PALETTES, ...SEQUENTIAL_RAMP_ROWS];
  const scales = rows.flatMap((row) => [paletteUsage(row, false), paletteUsage(row, true)]);
  const names = "GGPlot, ScaleFillContinuous, ScaleFillDiscrete";
  const children = scales.join("\n");
  return [
    {
      name: "palettes-svelte",
      language: "svelte",
      source: `<script lang="ts">\nimport { ${names} } from "@ggts-sh/svelte";\n</script>\n<GGPlot data={[]}>\n${children}\n</GGPlot>`,
      complete: true,
    },
    {
      name: "palettes-tsx",
      language: "tsx",
      source: `import { ${names} } from "@ggts-sh/react";\nexport const chart = (\n<GGPlot data={[]}>\n${children}\n</GGPlot>\n);`,
      complete: true,
    },
  ];
}

/** Adds code to the first line, so the line numbers of the snippet do not change. */
function program({ language, source, complete }: Snippet): string {
  if (complete) return source;
  const declared = new Set(
    [...source.matchAll(/import (?:type )?\{([^}]*)\}|(?:const|let|snippet) (\w+)/g)].flatMap(
      ([, imported, local]) =>
        local === undefined
          ? imported!.split(",").map((name) => name.replace(/^\s*type\s/, "").trim())
          : [local],
    ),
  );
  const missing = (pattern: RegExp) =>
    [...new Set([...source.matchAll(pattern)].map((match) => match[1]!))].filter(
      (name) => !declared.has(name),
    );
  const helpers = missing(/\b([a-z]\w*)\(/g).filter((name) => name in spec);
  const components = language === "ts" ? [] : missing(/<([A-Z]\w*)/g);
  const adapter = language === "tsx" ? "@ggts-sh/react" : "@ggts-sh/svelte";
  const values = (Object.keys(PRELUDE) as PreludeName[]).filter(
    (name) => !declared.has(name) && new RegExp(`\\b${name}\\b`).test(source),
  );
  const added =
    (helpers.length > 0 ? `import { ${helpers.join(", ")} } from "@ggts-sh/spec"; ` : "") +
    (components.length > 0 ? `import { ${components.join(", ")} } from "${adapter}"; ` : "") +
    values.map((name) => `let ${name} = null! as ${PRELUDE[name]}; `).join("");
  if (language !== "svelte") return `${added}export {}; ${source}\n`;
  return source.startsWith('<script lang="ts">')
    ? source.replace('<script lang="ts">', `<script lang="ts">${added}`)
    : `<script lang="ts">${added}</script>${source}\n`;
}

/** Writes the project of the agent guide from its files, and typechecks the Worker. */
function checkWorker(): void {
  const blocks = codeBlocks(guideMarkdown(WORKER_GUIDE));
  const file = (language: string) => {
    const matches = blocks.filter((block) => block.language === language);
    if (matches.length !== 1) throw new Error(`The agent guide needs one ${language} file`);
    return matches[0]!.source;
  };
  const dir = join(OUT_DIR, "worker");
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "Dockerfile"), file("dockerfile"));
  writeFileSync(join(dir, "wrangler.jsonc"), file("jsonc"));
  writeFileSync(join(dir, "src/index.ts"), file("ts"));
  // The secret is a string, so the typecheck must reject this file.
  writeFileSync(
    join(dir, "src/control.ts"),
    "export const wrong = (env: Env): number => env.ANTHROPIC_API_KEY;\n",
  );
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "esnext",
        module: "esnext",
        moduleResolution: "bundler",
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        types: ["./worker-configuration.d.ts"],
      },
      include: ["src", "worker-configuration.d.ts"],
    }),
  );
  // Wrangler does not run in Bun.
  const run = (tool: string, ...args: string[]) => {
    const result = Bun.spawnSync(
      ["node", join(import.meta.dir, "../node_modules/.bin", tool), ...args],
      { cwd: dir, env: { ...process.env, WRANGLER_SEND_METRICS: "false" } },
    );
    return {
      exitCode: result.exitCode,
      output: result.stdout.toString() + result.stderr.toString(),
    };
  };
  const types = run("wrangler", "types");
  if (types.exitCode !== 0) throw new Error(`wrangler types failed:\n${types.output}`);
  const { output } = run("tsc", "--project", dir, "--pretty", "false");
  const found = output.split("\n").filter((line) => line.includes("error TS"));
  const wrong = found.filter((line) => !line.startsWith("src/control.ts"));
  if (wrong.length === found.length) {
    throw new Error(`The typecheck accepts a wrong Worker:\n${output}`);
  }
  if (wrong.length > 0) throw new Error(`The Worker has type errors:\n${wrong.join("\n")}`);
}

const snippets = [
  ...guideSnippets(),
  ...ggplot2TableSnippets(),
  ...homeSnippets(),
  ...themePageSnippets(),
  ...palettePageSnippets(),
  ...CONTROLS,
];
rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR);
writeFileSync(
  join(OUT_DIR, "tsconfig.json"),
  JSON.stringify({
    extends: "../tsconfig.json",
    // A reader has `strict`, not the further checks of this repository.
    compilerOptions: {
      exactOptionalPropertyTypes: false,
      noPropertyAccessFromIndexSignature: false,
      noUncheckedIndexedAccess: false,
    },
    include: ["./*"],
  }),
);
for (const snippet of snippets) {
  writeFileSync(join(OUT_DIR, `${snippet.name}.${snippet.language}`), program(snippet));
}

const check = Bun.spawnSync(
  [
    process.execPath,
    "--bun",
    join(EXAMPLES_DIR, "..", "apps", "docs", "node_modules", ".bin", "svelte-check"),
    "--workspace",
    OUT_DIR,
    "--tsconfig",
    join(OUT_DIR, "tsconfig.json"),
    "--threshold",
    "error",
    "--output",
    "machine-verbose",
  ],
  { stderr: "inherit" },
);

interface Diagnostic {
  type: string;
  filename: string;
  start: { line: number };
  message: string;
}
const errors = check.stdout
  .toString()
  .split("\n")
  .flatMap((line): Diagnostic[] => {
    const json = /^\d+ (\{.*\})$/.exec(line)?.[1];
    return json === undefined ? [] : [JSON.parse(json) as Diagnostic];
  })
  .filter((diagnostic) => diagnostic.type === "ERROR");

const failed = new Set(errors.map(({ filename }) => filename.replace(/\.\w+$/, "")));
const accepted = CONTROLS.filter((control) => !failed.has(control.name));
if (accepted.length > 0) {
  console.error(check.stdout.toString());
  throw new Error(
    `The typecheck accepts wrong code: ${accepted.map(({ name }) => name).join(", ")}`,
  );
}

const problems = errors.filter(({ filename }) => !filename.startsWith("control-"));
for (const { filename, start, message } of problems) {
  const source = snippets.find((snippet) => filename.startsWith(`${snippet.name}.`))?.source;
  console.error(`${filename}:${String(start.line + 1)}: ${message}`);
  console.error(`    ${source?.split("\n")[start.line] ?? ""}`);
}
if (problems.length > 0) process.exit(1);
checkWorker();
rmSync(OUT_DIR, { recursive: true });
console.log(
  `${String(snippets.length - CONTROLS.length)} snippets and the Worker pass the typecheck`,
);
