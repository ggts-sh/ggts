/**
 * Bare-import check for `@ggts-sh/svelte` and `@ggts-sh/svelte/lean`, plus
 * parity between unbundled SSR and bundled Vite SSR output for `@ggts-sh/svelte` (#2389).
 */
import { afterEach, describe, expect, it } from "vitest";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";

import { getTemporalRuntime } from "../../core/dist/temporal-runtime.js";
import { render } from "svelte/server";
import { GGPlot, GeomLine, ScaleXDate, installTemporal } from "../src/lib/index.js";
import * as lean from "../src/lib/lean.js";

const svelteRoot = resolve(import.meta.dirname, "..");
const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function makeTempDir(): string {
  const cacheRoot = join(svelteRoot, "node_modules", ".cache");
  mkdirSync(cacheRoot, { recursive: true });
  const dir = mkdtempSync(join(cacheRoot, "ggts-svelte-temporal-parity-"));
  tempDirs.push(dir);
  return dir;
}

function extractAxisXTicks(html: string): string[] {
  const start = html.indexOf('<g class="gg-axis gg-axis-x"');
  if (start === -1) return [];
  let depth = 0;
  let pos = start;
  while (pos < html.length) {
    const open = html.indexOf("<g", pos);
    const close = html.indexOf("</g>", pos);
    if (close === -1) return [];
    if (open !== -1 && open < close) {
      depth++;
      pos = open + 2;
    } else {
      depth--;
      pos = close + 4;
      if (depth === 0) break;
    }
  }
  const axis = html.slice(start, pos);
  return [...axis.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map((match) =>
    (match[1] ?? "").trim(),
  );
}

async function bundleSvelteFixture(source: string, name: string): Promise<string> {
  const dir = makeTempDir();
  const componentFile = join(dir, `${name}.svelte`);
  const entryFile = join(dir, "entry.ts");
  const outDir = join(dir, "out");
  writeFileSync(componentFile, source);
  writeFileSync(
    entryFile,
    [
      `import { render } from "svelte/server";`,
      `import App from "./${name}.svelte";`,
      `export function renderApp(props) { return render(App, { props }).body; }`,
    ].join("\n"),
  );
  await build({
    configFile: false,
    logLevel: "error",
    plugins: [svelte({ compilerOptions: { generate: "server" } })],
    resolve: { dedupe: ["svelte"], conditions: ["svelte", "import", "module", "default"] },
    build: {
      ssr: entryFile,
      outDir,
      emptyOutDir: true,
      target: "es2022",
      rolldownOptions: {
        external: [/^svelte(?:\/|$)/],
        output: { format: "es", entryFileNames: "bundle.mjs" },
      },
      write: true,
    },
  });
  return join(outDir, "bundle.mjs");
}

const YEAR_DATA = [
  { x: "1835", y: 12 },
  { x: "1900", y: 19 },
  { x: "2026", y: 31 },
];
const ISO_DATA = [
  { x: "2026-03-04", y: 10 },
  { x: "2026-03-10", y: 15 },
  { x: "2026-03-18", y: 12 },
  { x: "2026-03-26", y: 22 },
];
const QUARTER_DATA = [
  { x: "2026-Q1", y: 10 },
  { x: "2026-Q3", y: 25 },
];

describe("Svelte temporal SSR and bundle parity (#2389)", () => {
  it("does not install the temporal runtime on bare barrel import", () => {
    void GGPlot;
    void GeomLine;
    void ScaleXDate;
    void installTemporal;
    void lean;
    expect(getTemporalRuntime()).toBeNull();
  });

  it("matches unbundled SSR and bundled Vite output without a date scale", async () => {
    const indexPath = join(svelteRoot, "src/lib/index.ts");
    const bundlePath = await bundleSvelteFixture(
      `<script lang="ts">
        import { GGPlot, GeomLine } from ${JSON.stringify(indexPath)};
        const { data } = $props();
      </script>
      <GGPlot {data} aes={{ x: "x", y: "y" }} width={480} height={320}>
        <GeomLine />
      </GGPlot>`,
      "NoDateScale",
    );
    const mod = (await import(pathToFileURL(bundlePath).href)) as {
      renderApp: (props: { data: readonly Record<string, unknown>[] }) => string;
    };
    const cases = { years: YEAR_DATA, iso: ISO_DATA, quarters: QUARTER_DATA };
    for (const [name, data] of Object.entries(cases)) {
      const unbundled = render(GGPlot, {
        props: {
          data,
          aes: { x: "x", y: "y" },
          layers: [{ geom: "line" as const }],
          width: 480,
          height: 320,
        },
      }).body;
      const bundled = mod.renderApp({ data });
      expect(extractAxisXTicks(unbundled), name).toEqual(extractAxisXTicks(bundled));
    }
    const years = mod.renderApp({ data: YEAR_DATA });
    const quarters = mod.renderApp({ data: QUARTER_DATA });
    expect(extractAxisXTicks(years)).toEqual(["1835", "1900", "2026"]);
    expect(extractAxisXTicks(quarters)).toEqual(["2026-Q1", "2026-Q3"]);
  }, 60_000);

  it("installs temporal support when ScaleXDate renders", async () => {
    const indexPath = join(svelteRoot, "src/lib/index.ts");
    const bundlePath = await bundleSvelteFixture(
      `<script lang="ts">
        import { GGPlot, GeomLine, ScaleXDate } from ${JSON.stringify(indexPath)};
        const { data } = $props();
      </script>
      <GGPlot {data} aes={{ x: "x", y: "y" }} width={480} height={320}>
        <GeomLine />
        <ScaleXDate />
      </GGPlot>`,
      "WithDateScale",
    );
    const mod = (await import(pathToFileURL(bundlePath).href)) as {
      renderApp: (props: { data: readonly Record<string, unknown>[] }) => string;
    };
    expect(extractAxisXTicks(mod.renderApp({ data: YEAR_DATA }))).toEqual([
      "1850",
      "1900",
      "1950",
      "2000",
    ]);
    expect(
      extractAxisXTicks(mod.renderApp({ data: ISO_DATA })).some((t) => t.startsWith("Mar")),
    ).toBe(true);
    expect(extractAxisXTicks(mod.renderApp({ data: QUARTER_DATA })).some((t) => t === "Jan")).toBe(
      true,
    );
  }, 60_000);
});
