/**
 * Post-build bundle guard: SVG-only `<GGPlot>` apps keep canvas mark drawers
 * and (in Svelte) `CanvasA11y` out of initial chunks and emit lazy chunks for
 * dynamic canvas loading. Skips when package dist/ output is absent.
 */
import { describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const svelteDist = join(root, "packages/svelte/dist/lean.js");
const reactDist = join(root, "packages/react/dist/lean.js");
const hasBuild = existsSync(svelteDist) && existsSync(reactDist);

const FORBIDDEN_INITIAL_MODULES = [
  "canvas-marks-points",
  "canvas-marks-paths",
  "canvas-marks-rects",
  "canvas-marks-segments",
  "canvas-marks.js",
  "canvas-paint",
  "/dom/canvas.js",
] as const;

interface ChunkLike {
  readonly type: string;
  readonly fileName: string;
  readonly isEntry?: boolean;
  readonly imports?: readonly string[];
  readonly modules?: Readonly<Record<string, unknown>>;
}

interface BuildResultLike {
  readonly output?: readonly ChunkLike[];
}

function splitChunks(result: unknown): {
  initial: ChunkLike[];
  async: ChunkLike[];
} {
  const results = (Array.isArray(result) ? result : [result]) as BuildResultLike[];
  const output = results.flatMap((entry) => entry.output ?? []);
  const byFile = new Map<string, ChunkLike>();
  const entries: ChunkLike[] = [];
  for (const item of output) {
    if (item.type !== "chunk") continue;
    byFile.set(item.fileName, item);
    if (item.isEntry === true) entries.push(item);
  }
  const seen = new Set<string>();
  const stack = [...entries];
  while (stack.length > 0) {
    const chunk = stack.pop();
    if (chunk === undefined || seen.has(chunk.fileName)) continue;
    seen.add(chunk.fileName);
    for (const dep of chunk.imports ?? []) {
      const target = byFile.get(dep);
      if (target !== undefined) stack.push(target);
    }
  }
  const initial = [...seen].map((name) => byFile.get(name)!);
  const async = [...byFile.values()].filter((chunk) => !seen.has(chunk.fileName));
  return { initial, async };
}

function moduleIds(chunks: readonly ChunkLike[]): string[] {
  return chunks.flatMap((chunk) => Object.keys(chunk.modules ?? {}));
}

function assertLazySplit(
  split: { initial: ChunkLike[]; async: ChunkLike[] },
  extraForbidden: readonly string[],
  expectedAsync: readonly string[],
): void {
  const initialIds = moduleIds(split.initial);
  const asyncIds = moduleIds(split.async);
  for (const pattern of [...FORBIDDEN_INITIAL_MODULES, ...extraForbidden]) {
    expect(
      initialIds.filter((id) => id.includes(pattern)),
      `initial chunk unexpectedly included ${pattern}`,
    ).toEqual([]);
  }
  for (const pattern of expectedAsync) {
    expect(
      asyncIds.some((id) => id.includes(pattern)),
      `expected async chunk containing ${pattern}`,
    ).toBe(true);
  }
}

describe.skipIf(!hasBuild)("SVG-only initial bundles exclude canvas drawers", () => {
  it("splits canvas drawers and CanvasA11y into async chunks in Svelte lean and default entries", async () => {
    const svelteReq = createRequire(join(root, "packages/svelte/package.json"));
    const vite = (await import(svelteReq.resolve("vite"))) as {
      build: (config: Record<string, unknown>) => Promise<unknown>;
    };
    const pluginMod = (await import(svelteReq.resolve("@sveltejs/vite-plugin-svelte"))) as {
      svelte: () => unknown;
    };
    const tmp = join(root, "packages/svelte/.tmp-lazy-canvas-test");
    try {
      for (const variant of [
        {
          name: "lean",
          entry: "../../dist/lean.js",
          setup: "registerBasicPoints();",
          imports: "GGPlot, GeomPoint, registerBasicPoints",
        },
        {
          name: "default",
          entry: "../../dist/index.js",
          setup: "",
          imports: "GGPlot, GeomPoint",
        },
      ]) {
        const dir = join(tmp, variant.name);
        mkdirSync(dir, { recursive: true });
        writeFileSync(
          join(dir, "index.html"),
          '<!doctype html><html><body><div id="app"></div><script type="module" src="/main.js"></script></body></html>',
        );
        writeFileSync(
          join(dir, "App.svelte"),
          `<script>\nimport { ${variant.imports} } from "${variant.entry}";\n${variant.setup}\nconst data = [{ x: 1, y: 2 }, { x: 2, y: 4 }];\n</script>\n<GGPlot {data} aes={{ x: "x", y: "y" }} width={400} height={300}><GeomPoint /></GGPlot>\n`,
        );
        writeFileSync(
          join(dir, "main.js"),
          'import { mount } from "svelte";\nimport App from "./App.svelte";\nmount(App, { target: document.getElementById("app") });\n',
        );
        const result = await vite.build({
          root: dir,
          logLevel: "silent",
          plugins: [pluginMod.svelte()],
          resolve: { dedupe: ["svelte"] },
          build: { write: false, minify: true },
        });
        assertLazySplit(
          splitChunks(result),
          ["CanvasA11y"],
          ["canvas-entry", "canvas-marks-points", "CanvasA11y"],
        );
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("splits canvas drawers into an async chunk in React lean and default entries", async () => {
    const reactReq = createRequire(join(root, "packages/react/package.json"));
    const vite = (await import(reactReq.resolve("vite"))) as {
      build: (config: Record<string, unknown>) => Promise<unknown>;
    };
    const pluginMod = (await import(reactReq.resolve("@vitejs/plugin-react"))) as {
      default: () => unknown;
    };
    const tmp = join(root, "packages/react/.tmp-lazy-canvas-test");
    try {
      for (const variant of [
        {
          name: "lean",
          entry: "../../dist/lean.js",
          setup: "registerBasicPoints();",
          imports: "GGPlot, GeomPoint, registerBasicPoints",
        },
        {
          name: "default",
          entry: "../../dist/index.js",
          setup: "",
          imports: "GGPlot, GeomPoint",
        },
      ]) {
        const dir = join(tmp, variant.name);
        mkdirSync(dir, { recursive: true });
        writeFileSync(
          join(dir, "index.html"),
          '<!doctype html><html><body><div id="app"></div><script type="module" src="/main.jsx"></script></body></html>',
        );
        writeFileSync(
          join(dir, "main.jsx"),
          `import React from "react";\nimport { createRoot } from "react-dom/client";\nimport { ${variant.imports} } from "${variant.entry}";\n${variant.setup}\nconst data = [{ x: 1, y: 2 }, { x: 2, y: 4 }];\ncreateRoot(document.getElementById("app")).render(<GGPlot data={data} aes={{ x: "x", y: "y" }} width={400} height={300}><GeomPoint /></GGPlot>);\n`,
        );
        const result = await vite.build({
          root: dir,
          logLevel: "silent",
          plugins: [pluginMod.default()],
          build: { write: false, minify: true },
        });
        assertLazySplit(splitChunks(result), [], ["canvas-entry", "canvas-marks-points"]);
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
