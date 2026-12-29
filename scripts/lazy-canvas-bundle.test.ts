/**
 * Post-build bundle guard: SVG-only `<GGPlot>` apps keep canvas mark drawers
 * and (in Svelte) `CanvasA11y` out of initial chunks and emit lazy chunks for
 * dynamic canvas loading. Skips when package dist/ output is absent.
 */
import { describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const svelteDist = join(root, "packages/svelte/dist/lean.js");
const reactDist = join(root, "packages/react/dist/lean.js");
const hasBuild = existsSync(svelteDist) && existsSync(reactDist);

const FORBIDDEN_INITIAL_MODULES = [
  "canvas-marks-mask",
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

interface Variant {
  readonly name: string;
  readonly entry: string;
  readonly setup: string;
  readonly imports: string;
}

const VARIANTS: readonly Variant[] = [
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
];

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
  return chunks.flatMap((chunk) =>
    Object.keys(chunk.modules ?? {}).map((id) => id.replaceAll("\\", "/")),
  );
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

async function runFrameworkCheck(opts: {
  pkgDir: string;
  writeFiles: (dir: string, variant: Variant) => void;
  build: (
    vite: { build: (config: Record<string, unknown>) => Promise<unknown> },
    dir: string,
    req: NodeJS.Require,
  ) => Promise<unknown>;
  extraForbidden: readonly string[];
  expectedAsync: readonly string[];
}): Promise<void> {
  const pkgRoot = join(root, opts.pkgDir);
  const req = createRequire(join(pkgRoot, "package.json"));
  const vite = (await import(req.resolve("vite"))) as {
    build: (config: Record<string, unknown>) => Promise<unknown>;
  };
  const tmp = mkdtempSync(join(pkgRoot, ".tmp-lazy-canvas-"));
  try {
    for (const variant of VARIANTS) {
      const dir = join(tmp, variant.name);
      mkdirSync(dir, { recursive: true });
      opts.writeFiles(dir, variant);
      const result = await opts.build(vite, dir, req);
      assertLazySplit(splitChunks(result), opts.extraForbidden, opts.expectedAsync);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

describe.skipIf(!hasBuild)("SVG-only initial bundles exclude canvas drawers", () => {
  it("splits canvas drawers and CanvasA11y into async chunks in Svelte lean and default entries", async () => {
    await runFrameworkCheck({
      pkgDir: "packages/svelte",
      extraForbidden: ["CanvasA11y"],
      expectedAsync: ["canvas-entry", "canvas-marks-points", "CanvasA11y"],
      writeFiles(dir, variant) {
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
      },
      async build(vite, dir, req) {
        const pluginMod = (await import(req.resolve("@sveltejs/vite-plugin-svelte"))) as {
          svelte: () => unknown;
        };
        return vite.build({
          root: dir,
          logLevel: "silent",
          plugins: [pluginMod.svelte()],
          resolve: { dedupe: ["svelte"] },
          build: { write: false, minify: true },
        });
      },
    });
  });

  it("splits canvas drawers into an async chunk in React lean and default entries", async () => {
    await runFrameworkCheck({
      pkgDir: "packages/react",
      extraForbidden: [],
      expectedAsync: ["canvas-entry", "canvas-marks-points"],
      writeFiles(dir, variant) {
        writeFileSync(
          join(dir, "index.html"),
          '<!doctype html><html><body><div id="app"></div><script type="module" src="/main.jsx"></script></body></html>',
        );
        writeFileSync(
          join(dir, "main.jsx"),
          `import React from "react";\nimport { createRoot } from "react-dom/client";\nimport { ${variant.imports} } from "${variant.entry}";\n${variant.setup}\nconst data = [{ x: 1, y: 2 }, { x: 2, y: 4 }];\ncreateRoot(document.getElementById("app")).render(<GGPlot data={data} aes={{ x: "x", y: "y" }} width={400} height={300}><GeomPoint /></GGPlot>);\n`,
        );
      },
      async build(vite, dir, req) {
        const pluginMod = (await import(req.resolve("@vitejs/plugin-react"))) as {
          default: () => unknown;
        };
        return vite.build({
          root: dir,
          logLevel: "silent",
          plugins: [pluginMod.default()],
          build: { write: false, minify: true },
        });
      },
    });
  });
});
