/**
 * Bundlers must drop static tables that no chart code reads.
 *
 * A bundler keeps a top-level expression when it cannot prove that the
 * expression has no side effects: object and array spreads, `new RegExp`,
 * `new Set` with an argument, and calls without a pure annotation. One kept
 * table also keeps every table it refers to.
 */
import { describe, expect, it } from "bun:test";
import path from "node:path";

const packages = path.join(import.meta.dir, "../../packages");
const VIRTUAL_ENTRY = "one-export-entry";

/** Bundle a program that reads one export of a module. */
async function bundleOneExport(file: string, name: string): Promise<string> {
  const specifier = JSON.stringify(path.join(packages, file));
  const result = await Bun.build({
    entrypoints: [VIRTUAL_ENTRY],
    plugins: [
      {
        name: VIRTUAL_ENTRY,
        setup(build) {
          build.onResolve({ filter: /^one-export-entry$/ }, () => ({
            path: VIRTUAL_ENTRY,
            namespace: VIRTUAL_ENTRY,
          }));
          build.onLoad({ filter: /.*/, namespace: VIRTUAL_ENTRY }, () => ({
            contents: `import { ${name} } from ${specifier}; console.log(${name});`,
            loader: "js",
          }));
        },
      },
    ],
  });
  return result.outputs[0]!.text();
}

describe("unused static tables", () => {
  it.each([
    ["core/dist/scales/categorical-palettes.js", "IPSUM_PALETTE", "CRAMERI_CATEGORICAL"],
    ["core/dist/scales/engine.js", "DEFAULT_MISSING_COLOR", "CYCLIC_SCHEMES"],
    ["core/dist/semantic-projection.js", "needsIntervalConsumptionWalk", "NO_INTERVAL_CANDIDATES"],
    ["compose/dist/grammar-families.js", "REPLACE_EMIT_ORDER", "GRAMMAR_FAMILIES"],
    ["spec/dist/schema-names.js", "CYCLIC_SCHEME_NAMES", "COLOR_SCHEME_NAMES"],
    ["spec/dist/temporal-interval.js", "MAX_TEMPORAL_MAJOR_TICKS", "INTERVAL_RE"],
  ])("%s: a program that reads only %s does not contain %s", async (file, used, unused) => {
    const code = await bundleOneExport(file, used);
    expect(code).toContain(used);
    expect(code).not.toContain(unused);
  });
});
