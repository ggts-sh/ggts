/**
 * Bare-import check for `@ggts-sh/react` and `@ggts-sh/react/lean`, plus parity
 * between unbundled Node.js SSR and `bun build` output for `@ggts-sh/react` (#2389).
 */
import { afterEach, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const tempDirs: string[] = [];
const reactRoot = resolve(import.meta.dirname, "..");
const repoRoot = resolve(reactRoot, "..", "..");
const temporalRuntimePath = join(repoRoot, "packages/core/dist/temporal-runtime.js");

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function makeTempDir(): string {
  const cacheRoot = join(reactRoot, "node_modules", ".cache");
  mkdirSync(cacheRoot, { recursive: true });
  const dir = mkdtempSync(join(cacheRoot, "ggts-react-temporal-parity-"));
  tempDirs.push(dir);
  return dir;
}

function runScript(runtime: "node" | "bun", file: string): string {
  const result = spawnSync(runtime, [file], {
    cwd: reactRoot,
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(`${runtime} ${file} failed (${result.status}):\n${result.stderr}`);
  }
  return result.stdout.trim();
}

function bundleScript(entry: string, outFile: string): void {
  const result = spawnSync(
    "bun",
    ["build", entry, "--target=node", "--format=esm", "--outfile", outFile],
    {
      cwd: reactRoot,
      encoding: "utf8",
    },
  );
  if (result.status !== 0) {
    throw new Error(`bun build ${entry} failed (${result.status}):\n${result.stderr}`);
  }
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

const CASES = {
  years: {
    data: [
      { x: "1835", y: 12 },
      { x: "1900", y: 19 },
      { x: "2026", y: 31 },
    ],
    calendarTicks: ["1850", "1900", "1950", "2000"],
  },
  iso: {
    data: [
      { x: "2026-03-04", y: 10 },
      { x: "2026-03-10", y: 15 },
      { x: "2026-03-18", y: 12 },
      { x: "2026-03-26", y: 22 },
    ],
  },
  quarters: {
    data: [
      { x: "2026-Q1", y: 10 },
      { x: "2026-Q3", y: 25 },
    ],
  },
} as const;

describe("React temporal SSR and bundle parity (#2389)", () => {
  it("does not install the temporal runtime on bare barrel imports", () => {
    const dir = makeTempDir();
    for (const specifier of ["@ggts-sh/react", "@ggts-sh/react/lean"]) {
      const entry = join(dir, `bare-${specifier.replaceAll(/[^a-z0-9]/gi, "_")}.mjs`);
      writeFileSync(
        entry,
        [
          `import { GGPlot, GeomLine } from ${JSON.stringify(specifier)};`,
          `import { getTemporalRuntime } from ${JSON.stringify(temporalRuntimePath)};`,
          `void GGPlot; void GeomLine;`,
          `console.log(JSON.stringify({ installed: getTemporalRuntime() !== null }));`,
        ].join("\n"),
      );
      expect(JSON.parse(runScript("node", entry))).toEqual({ installed: false });
      expect(JSON.parse(runScript("bun", entry))).toEqual({ installed: false });
    }
  }, 30_000);

  it("matches unbundled Node.js SSR and bun build output without a date scale", () => {
    const dir = makeTempDir();
    const entry = join(dir, "no-date-scale.mjs");
    const bundled = join(dir, "no-date-scale.bundle.mjs");
    writeFileSync(
      entry,
      [
        `import { createElement } from "react";`,
        `import { renderToString } from "react-dom/server";`,
        `import { GGPlot, GeomLine } from "@ggts-sh/react";`,
        `const cases = ${JSON.stringify({
          years: CASES.years.data,
          iso: CASES.iso.data,
          quarters: CASES.quarters.data,
        })};`,
        `const out = {};`,
        `for (const [name, data] of Object.entries(cases)) {`,
        `  out[name] = renderToString(`,
        `    createElement(GGPlot, { data, aes: { x: "x", y: "y" }, width: 480, height: 320 }, createElement(GeomLine)),`,
        `  );`,
        `}`,
        `console.log(JSON.stringify(out));`,
      ].join("\n"),
    );
    bundleScript(entry, bundled);

    const unbundledHtml = JSON.parse(runScript("node", entry)) as Record<string, string>;
    const bundledHtml = JSON.parse(runScript("node", bundled)) as Record<string, string>;

    for (const name of Object.keys(CASES)) {
      expect(extractAxisXTicks(unbundledHtml[name] ?? "")).toEqual(
        extractAxisXTicks(bundledHtml[name] ?? ""),
      );
    }
    expect(extractAxisXTicks(unbundledHtml["years"] ?? "")).toEqual(["1835", "1900", "2026"]);
    expect(extractAxisXTicks(unbundledHtml["quarters"] ?? "")).toEqual(["2026-Q1", "2026-Q3"]);
  }, 30_000);

  it("installs temporal support and renders calendar ticks when ScaleXDate renders or installTemporal runs", () => {
    const dir = makeTempDir();
    const withScaleEntry = join(dir, "with-scale.mjs");
    const withScaleBundle = join(dir, "with-scale.bundle.mjs");
    writeFileSync(
      withScaleEntry,
      [
        `import { createElement } from "react";`,
        `import { renderToString } from "react-dom/server";`,
        `import { GGPlot, GeomLine, ScaleXDate } from "@ggts-sh/react";`,
        `const cases = ${JSON.stringify({
          years: CASES.years.data,
          iso: CASES.iso.data,
          quarters: CASES.quarters.data,
        })};`,
        `const out = {};`,
        `for (const [name, data] of Object.entries(cases)) {`,
        `  out[name] = renderToString(`,
        `    createElement(GGPlot, { data, aes: { x: "x", y: "y" }, width: 480, height: 320 }, createElement(GeomLine), createElement(ScaleXDate)),`,
        `  );`,
        `}`,
        `console.log(JSON.stringify(out));`,
      ].join("\n"),
    );
    bundleScript(withScaleEntry, withScaleBundle);

    const unbundled = JSON.parse(runScript("node", withScaleEntry)) as Record<string, string>;
    const bundled = JSON.parse(runScript("node", withScaleBundle)) as Record<string, string>;

    for (const name of Object.keys(CASES)) {
      expect(extractAxisXTicks(unbundled[name] ?? "")).toEqual(
        extractAxisXTicks(bundled[name] ?? ""),
      );
    }
    expect(extractAxisXTicks(unbundled["years"] ?? "")).toEqual([...CASES.years.calendarTicks]);
    expect(extractAxisXTicks(unbundled["iso"] ?? "").some((tick) => tick.startsWith("Mar"))).toBe(
      true,
    );
    expect(extractAxisXTicks(unbundled["quarters"] ?? "").some((tick) => tick === "Jan")).toBe(
      true,
    );

    const withInstallEntry = join(dir, "with-install.mjs");
    const withInstallBundle = join(dir, "with-install.bundle.mjs");
    writeFileSync(
      withInstallEntry,
      [
        `import { createElement } from "react";`,
        `import { renderToString } from "react-dom/server";`,
        `import { GGPlot, GeomLine, installTemporal } from "@ggts-sh/react";`,
        `installTemporal();`,
        `const html = renderToString(`,
        `  createElement(GGPlot, { data: ${JSON.stringify(CASES.years.data)}, aes: { x: "x", y: "y" }, width: 480, height: 320 }, createElement(GeomLine)),`,
        `);`,
        `console.log(JSON.stringify({ html }));`,
      ].join("\n"),
    );
    bundleScript(withInstallEntry, withInstallBundle);

    const unbundledInstall = JSON.parse(runScript("node", withInstallEntry)) as { html: string };
    const bundledInstall = JSON.parse(runScript("node", withInstallBundle)) as { html: string };
    expect(extractAxisXTicks(unbundledInstall.html)).toEqual([...CASES.years.calendarTicks]);
    expect(extractAxisXTicks(bundledInstall.html)).toEqual([...CASES.years.calendarTicks]);
  }, 30_000);
});
