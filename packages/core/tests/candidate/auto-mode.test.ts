import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { AUTO_MODE_CODE, AUTO_MODES } from "../../src/candidate-auto-mode.ts";

const SRC_DIR = join(import.meta.dir, "../../src");

function runtimeImports(relPath: string): string[] {
  const source = readFileSync(join(SRC_DIR, relPath), "utf8");
  const specs: string[] = [];
  for (const match of source.matchAll(
    /^(?:import|export)\s+(?!type\s)[\s\S]*?from\s+"([^"]+)"/gm,
  )) {
    specs.push(match[1]!);
  }
  return specs;
}

describe("candidate-auto-mode leaf module", () => {
  it("maps every resolved inspect mode bijectively to its compact code", () => {
    expect(AUTO_MODES).toEqual(["exact", "x", "y", "xy"]);
    for (let code = 0; code < AUTO_MODES.length; code++) {
      expect(AUTO_MODE_CODE[AUTO_MODES[code]!]).toBe(code);
    }
  });

  it("has zero runtime imports", () => {
    expect(runtimeImports("candidate-auto-mode.ts")).toEqual([]);
  });

  it("keeps pipeline candidate source columns off the candidate-store index graph", () => {
    const specs = runtimeImports("pipeline/candidate-source-columns.ts");
    expect(specs.some((spec) => spec.includes("candidate-store-indexes"))).toBe(false);
    expect(specs.some((spec) => spec.includes("candidate-auto-mode"))).toBe(true);
  });

  it("has no runtime import cycles across candidate store internals", () => {
    const files = [
      "candidate-auto-mode.ts",
      "candidate-store.ts",
      "candidate-store-build.ts",
      "candidate-store-indexes.ts",
      "candidate-store-index-build.ts",
      "candidate-store-orders.ts",
      "candidate-store-axis-groups.ts",
      "candidate-store-coincidence.ts",
      "candidate-store-filled-spans.ts",
      "candidate-store-extended-aabb.ts",
      "candidate-store-point-spatial.ts",
      "candidate-store-nearest.ts",
      "candidate-hit-geometry.ts",
      "candidate-hit-resolve.ts",
    ];
    const known = new Set(files);
    const graph = new Map<string, string[]>();
    for (const file of files) {
      const deps = runtimeImports(file)
        .filter((spec) => spec.startsWith("./"))
        .map((spec) => spec.slice(2).replace(/\.js$/, ".ts"))
        .filter((target) => known.has(target));
      graph.set(file, deps);
    }
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (node: string, stack: string[]): void => {
      if (visited.has(node)) return;
      if (visiting.has(node)) {
        throw new Error(`runtime cycle detected: ${[...stack, node].join(" -> ")}`);
      }
      visiting.add(node);
      for (const dep of graph.get(node) ?? []) visit(dep, [...stack, node]);
      visiting.delete(node);
      visited.add(node);
    };
    for (const file of files) visit(file, []);
  });
});
