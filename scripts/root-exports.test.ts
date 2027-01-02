/**
 * A root entry point holds public API only (CONTRIBUTING.md, "Stability
 * policy"). Helpers that the ggts packages share live in the `internal`
 * entries. Tables that only the docs site reads have no package entry.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const PACKAGES = join(import.meta.dir, "..", "packages");

/** Names in the `export { … }` lists of a barrel (plus `export type { … }` unless `valuesOnly`). The Svelte barrel imports components, so Bun cannot load it. */
function exportedNames(file: string, { valuesOnly = false } = {}): string[] {
  const source = readFileSync(join(PACKAGES, file), "utf8");
  const pattern = valuesOnly ? /^export \{([^}]*)\}/gm : /^export (?:type )?\{([^}]*)\}/gm;
  return [...source.matchAll(pattern)].flatMap((match) =>
    match[1]!
      .split(",")
      .map((name) => name.trim())
      .filter((name) => name !== "" && (!valuesOnly || !name.startsWith("type ")))
      .map((name) => (valuesOnly ? name : name.replace(/^type /, "")).replace(/^.* as /, "")),
  );
}

const ROOTS: Readonly<Record<string, readonly string[]>> = {
  spec: Object.keys(await import("../packages/spec/src/index.ts")),
  core: Object.keys(await import("../packages/core/src/index.ts")),
  compose: Object.keys(await import("../packages/compose/src/index.ts")),
  cli: Object.keys(await import("../packages/cli/src/index.ts")),
  react: exportedNames("react/src/lean.ts"),
  svelte: exportedNames("svelte/src/lib/lean.ts"),
};

const COMPONENTS = [
  "GGPlot",
  "GGPlotStatic",
  "GeomPoint",
  "ScaleXLog10",
  "CoordFixed",
  "FacetWrap",
  "GuideLegend",
  "Labs",
  "ThemeHrbr",
  "Inspect",
  "createPlotInteraction",
  "COMPOSITION_DIAGNOSTIC_CATALOG",
];
const AUTHORING = ["aes", "gg", "normalize", "validate", "lintSpec", "toPortable"];
const RENDERING = ["renderToSVGString", "runPipeline", "registerAll", "registerBasicPoints"];

describe("root entry points", () => {
  it.each([
    ["spec", [...AUTHORING, "scaleXLog10", "scale_x_log10", "coordFixed", "guideLegend", "ymd"]],
    ["core", [...RENDERING, "PipelineError", "runCLI"]],
    ["compose", ["assemblePortableSpec"]],
    ["react", [...COMPONENTS, ...AUTHORING, ...RENDERING]],
    ["svelte", [...COMPONENTS, ...AUTHORING, ...RENDERING]],
    ["cli", ["runCLI"]],
  ])("%s keeps the runtime API", (root, names) => {
    expect(names.filter((name) => !ROOTS[root]!.includes(name))).toEqual([]);
  });

  it("exports no reference table, limit constant, or TypeBox schema", () => {
    const internal =
      /_REFERENCE|Reference(?:List|Primaries|ByFamily)$|^SCALE_CAPABILITIES$|^GEOM_PARAM_KEYS$|^(?:MAX|MIN)_|^TEMPORAL_|_REFERENCE_YEAR$|Schema$|^SpecModule$|_CATALOG$/;
    // The skill documents these three catalogs for the `ondiagnostic` callback.
    const documented = /^(?:INTERACTION|DEPRECATION|COMPOSITION)_DIAGNOSTIC_CATALOG$/;
    for (const [root, names] of Object.entries(ROOTS)) {
      const leaks = names.filter((name) => internal.test(name) && !documented.test(name));
      expect(leaks, root).toEqual([]);
    }
  });

  it("exports the same Coord* components from React and Svelte lean barrels", () => {
    const reactCoords = exportedNames("react/src/lean.ts", { valuesOnly: true })
      .filter((name) => name.startsWith("Coord"))
      .toSorted();
    const svelteCoords = exportedNames("svelte/src/lib/lean.ts", { valuesOnly: true })
      .filter((name) => name.startsWith("Coord"))
      .toSorted();
    expect(reactCoords).toEqual(svelteCoords);
    expect(reactCoords).toEqual([
      "Coord",
      "CoordCartesian",
      "CoordEqual",
      "CoordFixed",
      "CoordFlip",
      "CoordPolar",
      "CoordRadial",
      "CoordSf",
      "CoordTransform",
    ]);
    for (const entry of ["react/src/index.ts", "svelte/src/lib/index.ts"]) {
      expect(readFileSync(join(PACKAGES, entry), "utf8"), entry).toContain(
        'export * from "./lean.js";',
      );
    }
  });

  it("shares no name with an internal entry", async () => {
    for (const root of ["spec", "core", "compose"]) {
      const internal = (await import(join(PACKAGES, root, "src", "internal-entry.ts"))) as Record<
        string,
        unknown
      >;
      expect(Object.keys(internal).length, root).toBeGreaterThan(0);
      expect(
        Object.keys(internal).filter((name) => ROOTS[root]!.includes(name)),
        root,
      ).toEqual([]);
    }
  });
});
