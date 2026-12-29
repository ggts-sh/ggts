/**
 * GGPlotStatic production bundle graph and size check.
 *
 * Verifies that lean Svelte and React GGPlotStatic bundles exclude every
 * interaction module, candidate-store module, host-runtime, and plot-engine
 * file, and reports raw + gzip-9 KB sizes compared to GGPlot.
 */
import { describe, expect, it } from "bun:test";
import react from "@vitejs/plugin-react";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { build, minify } from "vite";

const root = import.meta.dir;
const svelteSrc = path.join(root, "../../packages/svelte/src/lib");
const reactSrc = path.join(root, "../../packages/react/src");

const BANNED_PATTERNS = [
  "candidate-store",
  "candidate-hit-",
  "candidate-construction",
  "build-candidates",
  "install-candidates",
  "interaction-entry",
  "Tooltip.svelte",
  "InteractionOverlay",
  "SceneOverlays",
  "CaptureSurface",
  "LegendTargets",
  "LegendFilters",
  "StatusChrome",
  "inspect-geom-advisories",
  "interaction-diagnostics",
  "host-zoom",
  "semantic-viewport",
  "plot-interactions",
  "plot-legend-",
  "plot-tooltip",
  "plot-chrome",
  "plot-accessibility",
  "plot-diagnostics",
  "host-runtime",
  "plot-engine.svelte",
  "plot-engine-deriveds.svelte",
  "svelte/src/lib/host-init",
  "react/src/host-init",
  "svelte/src/lib/interaction/",
  "core/dist/interaction",
];

type BundleStats = {
  moduleIds: string[];
  rawBytes: number;
  gzipBytes: number;
};

function kb(bytes: number): number {
  return Math.round((bytes / 1024) * 10) / 10;
}

async function buildBundle(input: {
  name: string;
  entry: string;
  framework: "svelte" | "react";
}): Promise<BundleStats> {
  const outDir = path.join(root, "results", "bundles", `_ggplot-static-${input.name}`);
  mkdirSync(outDir, { recursive: true });
  const prevNodeEnv = process.env["NODE_ENV"];
  process.env["NODE_ENV"] = "production";
  try {
    const result = await build({
      configFile: false,
      logLevel: "error",
      plugins: [
        input.framework === "svelte"
          ? svelte({ compilerOptions: { css: "injected" }, emitCss: false })
          : react(),
      ],
      define: { "process.env.NODE_ENV": JSON.stringify("production") },
      build: {
        lib: {
          entry: input.entry,
          formats: ["es"],
          fileName: () => "bundle.js",
        },
        outDir,
        emptyOutDir: true,
        minify: "esbuild",
        target: "es2022",
        rollupOptions: { external: [] },
        write: true,
      },
      resolve: {
        conditions:
          input.framework === "svelte"
            ? ["svelte", "browser", "import", "module", "production", "default"]
            : ["browser", "import", "module", "production", "default"],
        alias: [
          { find: /^@ggts-sh\/svelte$/, replacement: path.join(svelteSrc, "index.ts") },
          { find: /^@ggts-sh\/svelte\/lean$/, replacement: path.join(svelteSrc, "lean.ts") },
          { find: /^@ggts-sh\/react$/, replacement: path.join(reactSrc, "index.ts") },
          { find: /^@ggts-sh\/react\/lean$/, replacement: path.join(reactSrc, "lean.ts") },
        ],
      },
    });
    const outputs = (Array.isArray(result) ? result : [result]).flatMap((item) =>
      "output" in item ? item.output : [],
    );
    const chunks = outputs.filter((item) => item.type === "chunk");
    const entryChunk = chunks.find((item) => item.isEntry) ?? chunks[0];
    if (entryChunk === undefined) throw new Error("expected an entry chunk output");
    const byFile = new Map(chunks.map((item) => [item.fileName, item]));
    const staticChunks: typeof chunks = [];
    const visited = new Set<string>();
    const queue = [entryChunk.fileName];
    while (queue.length > 0) {
      const fileName = queue.shift()!;
      if (visited.has(fileName)) continue;
      visited.add(fileName);
      const current = byFile.get(fileName);
      if (current === undefined) continue;
      staticChunks.push(current);
      for (const dep of current.imports) queue.push(dep);
    }
    const moduleIds = [...new Set(staticChunks.flatMap((item) => Object.keys(item.modules)))];
    let combinedCode = "";
    for (const current of staticChunks) {
      const chunkPath = path.join(outDir, current.fileName);
      const minified = await minify(chunkPath, readFileSync(chunkPath, "utf8"), { module: true });
      if (minified.errors.length > 0) {
        throw new Error(minified.errors.map((error) => error.message).join("\n"));
      }
      combinedCode += minified.code;
    }
    const raw = Buffer.from(combinedCode);
    return {
      moduleIds,
      rawBytes: raw.byteLength,
      gzipBytes: gzipSync(raw, { level: 9 }).byteLength,
    };
  } finally {
    if (prevNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = prevNodeEnv;
  }
}

async function assertStaticBundle(input: {
  name: string;
  label: string;
  fullEntry: string;
  staticEntry: string;
  framework: "svelte" | "react";
}): Promise<void> {
  const full = await buildBundle({
    name: `${input.name}-full`,
    entry: path.join(root, input.fullEntry),
    framework: input.framework,
  });
  const stat = await buildBundle({
    name: `${input.name}-static`,
    entry: path.join(root, input.staticEntry),
    framework: input.framework,
  });
  for (const pattern of BANNED_PATTERNS) {
    expect(
      stat.moduleIds.filter((id) => id.includes(pattern)),
      `unexpected module matching ${pattern}`,
    ).toEqual([]);
  }
  console.log(
    `${input.label}: GGPlot=${kb(full.rawBytes)}KB raw / ${kb(full.gzipBytes)}KB gz, GGPlotStatic=${kb(stat.rawBytes)}KB raw / ${kb(stat.gzipBytes)}KB gz`,
  );
  expect(stat.rawBytes).toBeLessThan(full.rawBytes);
  expect(stat.gzipBytes).toBeLessThan(full.gzipBytes);
}

describe("GGPlotStatic production bundles", () => {
  it("excludes interaction runtime and shrinks Svelte lean bundle", async () => {
    await assertStaticBundle({
      name: "svelte",
      label: "svelte-lean",
      fullEntry: "fixtures/ggplot-scatter-lean/entry.ts",
      staticEntry: "fixtures/ggplot-static-scatter-lean/entry.ts",
      framework: "svelte",
    });
  }, 120_000);

  it("excludes interaction runtime and shrinks React lean bundle", async () => {
    await assertStaticBundle({
      name: "react",
      label: "react-lean",
      fullEntry: "components/ggsvelte-react/ScatterChartLean.tsx",
      staticEntry: "components/ggsvelte-react/ScatterChartStaticLean.tsx",
      framework: "react",
    });
  }, 120_000);
});
