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
    const chunk = outputs.find((item) => item.type === "chunk");
    if (chunk?.type !== "chunk") throw new Error("expected a chunk output");
    const bundlePath = path.join(outDir, "bundle.js");
    const minified = await minify(bundlePath, readFileSync(bundlePath, "utf8"), { module: true });
    if (minified.errors.length > 0) {
      throw new Error(minified.errors.map((error) => error.message).join("\n"));
    }
    const raw = Buffer.from(minified.code);
    return {
      moduleIds: Object.keys(chunk.modules),
      rawBytes: raw.byteLength,
      gzipBytes: gzipSync(raw, { level: 9 }).byteLength,
    };
  } finally {
    if (prevNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = prevNodeEnv;
  }
}

describe("GGPlotStatic production bundles", () => {
  it("excludes interaction runtime and shrinks Svelte lean bundle", async () => {
    const full = await buildBundle({
      name: "svelte-full",
      entry: path.join(root, "fixtures/ggplot-scatter-lean/entry.ts"),
      framework: "svelte",
    });
    const stat = await buildBundle({
      name: "svelte-static",
      entry: path.join(root, "fixtures/ggplot-static-scatter-lean/entry.ts"),
      framework: "svelte",
    });
    for (const pattern of BANNED_PATTERNS) {
      expect(
        stat.moduleIds.filter((id) => id.includes(pattern)),
        `unexpected module matching ${pattern}`,
      ).toEqual([]);
    }
    console.log(
      `svelte-lean: GGPlot=${kb(full.rawBytes)}KB raw / ${kb(full.gzipBytes)}KB gz, GGPlotStatic=${kb(stat.rawBytes)}KB raw / ${kb(stat.gzipBytes)}KB gz`,
    );
    expect(stat.rawBytes).toBeLessThan(full.rawBytes);
    expect(stat.gzipBytes).toBeLessThan(full.gzipBytes);
  }, 120_000);

  it("excludes interaction runtime and shrinks React lean bundle", async () => {
    const full = await buildBundle({
      name: "react-full",
      entry: path.join(root, "components/ggsvelte-react/ScatterChartLean.tsx"),
      framework: "react",
    });
    const stat = await buildBundle({
      name: "react-static",
      entry: path.join(root, "components/ggsvelte-react/ScatterChartStaticLean.tsx"),
      framework: "react",
    });
    for (const pattern of BANNED_PATTERNS) {
      expect(
        stat.moduleIds.filter((id) => id.includes(pattern)),
        `unexpected module matching ${pattern}`,
      ).toEqual([]);
    }
    console.log(
      `react-lean: GGPlot=${kb(full.rawBytes)}KB raw / ${kb(full.gzipBytes)}KB gz, GGPlotStatic=${kb(stat.rawBytes)}KB raw / ${kb(stat.gzipBytes)}KB gz`,
    );
    expect(stat.rawBytes).toBeLessThan(full.rawBytes);
    expect(stat.gzipBytes).toBeLessThan(full.gzipBytes);
  }, 120_000);
});
