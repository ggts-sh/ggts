/**
 * Vite tree-shaken client graphs for the competitive lean ggsvelte entries
 * (SVG + canvas) must not include temporal-polyfill. The same applies
 * to one import of a small helper or of a React scale that has no dates.
 */
import { describe, expect, it } from "bun:test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "vite";

const root = import.meta.dir;

async function buildEntry(entryName: string): Promise<{ moduleIds: string[]; rawBytes: number }> {
  const outDir = path.join(
    root,
    "results",
    "bundles",
    `_lean-polyfill-test-${path.basename(entryName)}`,
  );
  mkdirSync(outDir, { recursive: true });

  const result = await build({
    configFile: false,
    logLevel: "error",
    build: {
      lib: {
        entry: path.resolve(root, "entries", entryName),
        formats: ["es"],
        fileName: () => "bundle.js",
      },
      outDir,
      emptyOutDir: true,
      minify: "esbuild",
      target: "es2022",
      rollupOptions: { external: [/^react/] },
      write: true,
    },
    resolve: {
      conditions: ["import", "module", "default"],
    },
  });

  const outputs = (Array.isArray(result) ? result : [result]).flatMap((item) => item.output ?? []);
  const chunk = outputs.find((item) => item.type === "chunk");
  expect(chunk?.type).toBe("chunk");
  if (chunk?.type !== "chunk") throw new Error("expected a chunk output");

  const raw = readFileSync(path.join(outDir, "bundle.js"));
  return { moduleIds: Object.keys(chunk.modules), rawBytes: raw.byteLength };
}

const OPT_IN_FEATURE_PATTERNS = [
  /facets-wrap\.js$/,
  /panel-layout-facet-geometry\.js$/,
  /facet-axis-sharing\.js$/,
  /color-contrast\.js$/,
  /coord-polar\.js$/,
  /coord-tessellation\.js$/,
  /coord-path-project\.js$/,
  /coord-geometry\.js$/,
];

function expectPolyfillFree(
  { moduleIds, rawBytes }: { moduleIds: string[]; rawBytes: number },
  maxRawBytes: number,
): void {
  expect(moduleIds.filter((id) => id.includes("node_modules/temporal-polyfill/"))).toEqual([]);
  expect(moduleIds.filter((id) => id.includes("temporal-polyfill"))).toEqual([]);
  expect(moduleIds.filter((id) => /temporal-parse(?:-format)?\.js$/.test(id))).toEqual([]);
  expect(moduleIds.filter((id) => /stats\/spoke\.js$|position-boxplot\.js$/.test(id))).toEqual([]);
  for (const pattern of OPT_IN_FEATURE_PATTERNS) {
    expect(
      moduleIds.filter((id) => pattern.test(id)),
      String(pattern),
    ).toEqual([]);
  }

  // Pre-fix lean graphs carried the polyfill (~210KB raw extra); stay under the floor.
  expect(rawBytes).toBeGreaterThan(50_000);
  expect(rawBytes).toBeLessThan(maxRawBytes);
}

describe("lean competitive SVG graph", () => {
  it("excludes the Temporal polyfill after minify", async () => {
    // Pre-fix lean SVG was ~827KB raw with polyfill; keep the 700KB floor.
    expectPolyfillFree(await buildEntry("ggsvelte-svg__scatter-color.ts"), 700_000);
  }, 120_000);
});

describe("lean competitive canvas graph", () => {
  it("excludes the Temporal polyfill after minify", async () => {
    // Canvas marks need planStrata; it must come from the lean render graph,
    // not the full @ggts-sh/core barrel (which installs Temporal on import).
    expectPolyfillFree(await buildEntry("ggsvelte-canvas__scatter-color.ts"), 700_000);
  }, 120_000);
});

describe("one import of a public package", () => {
  const heavy = /temporal-polyfill|plot-spec-validator/;
  const cases: [name: string, from: string][] = [
    ["aes", "@ggts-sh/spec"],
    ["aes", "@ggts-sh/react"],
    ["ymd", "@ggts-sh/spec"],
    ["parseTemporalFormat", "@ggts-sh/spec"],
    ["fromEpochSeconds", "@ggts-sh/spec"],
  ];
  const entries = path.join(root, "results", "one-import");

  async function buildOneImport(
    name: string,
    from: string,
  ): Promise<{ moduleIds: string[]; rawBytes: number }> {
    mkdirSync(entries, { recursive: true });
    const entry = path.join(entries, `${name}-${path.basename(from)}.ts`);
    writeFileSync(entry, `export { ${name} } from "${from}";\n`);
    return buildEntry(entry);
  }

  async function moduleIdsFor(name: string, from: string): Promise<string[]> {
    return (await buildOneImport(name, from)).moduleIds;
  }

  for (const [name, from] of cases) {
    it(`${name} from ${from} has no polyfill and no validator`, async () => {
      expect((await moduleIdsFor(name, from)).filter((id) => heavy.test(id))).toEqual([]);
    }, 120_000);
  }

  it("ScaleXLog10 from @ggts-sh/react/lean excludes heavy modules and install-temporal and stays small", async () => {
    const { moduleIds, rawBytes } = await buildOneImport("ScaleXLog10", "@ggts-sh/react/lean");
    expect(moduleIds.filter((id) => heavy.test(id))).toEqual([]);
    expect(moduleIds.filter((id) => id.includes("install-temporal"))).toEqual([]);
    expect(rawBytes).toBeLessThan(5_000);
  }, 120_000);

  it("ScaleColorBrewer from @ggts-sh/react excludes heavy modules and install-temporal", async () => {
    const ids = await moduleIdsFor("ScaleColorBrewer", "@ggts-sh/react");
    expect(ids.filter((id) => heavy.test(id))).toEqual([]);
    expect(ids.filter((id) => id.includes("install-temporal"))).toEqual([]);
  }, 120_000);

  it("a React date scale keeps the built-in Intl resolver without npm temporal-polyfill", async () => {
    const ids = await moduleIdsFor("ScaleXDate", "@ggts-sh/react");
    expect(ids.filter((id) => id.includes("node_modules/temporal-polyfill/"))).toEqual([]);
    expect(ids.filter((id) => id.includes("temporal-polyfill")).length).toBeGreaterThan(0);
    expect(ids.filter((id) => id.includes("install-temporal")).length).toBeGreaterThan(0);
  }, 120_000);

  it("GeomPoint from @ggts-sh/react/lean excludes the 49-geom GEOM_PARAM_KEYS table", async () => {
    const ids = await moduleIdsFor("GeomPoint", "@ggts-sh/react/lean");
    expect(ids.filter((id) => id.includes("generated/geom-param-keys"))).toEqual([]);
  }, 120_000);
});
