import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { AUTO_MODE_CODE, AUTO_MODES } from "../../src/candidate-auto-mode.ts";

const SRC_DIR = join(import.meta.dir, "../../src");

function hasRuntimeSpecifier(clause: string): boolean {
  const trimmed = clause.trim();
  if (trimmed.startsWith("type ")) return false;
  const braced = /^\{([\s\S]*)\}$/.exec(trimmed);
  if (braced === null) return true;
  const items = braced[1]!
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return items.some((item) => !item.startsWith("type "));
}

function runtimeImports(relPath: string): string[] {
  const source = readFileSync(join(SRC_DIR, relPath), "utf8");
  const specs: string[] = [];
  for (const match of source.matchAll(/^(?:import|export)\s+([\s\S]*?)\s+from\s+"([^"]+)"/gm)) {
    if (hasRuntimeSpecifier(match[1]!)) specs.push(match[2]!);
  }
  for (const match of source.matchAll(/^import\s+"([^"]+)"/gm)) {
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

  it("has no runtime import cycles across candidate modules", () => {
    const files = readdirSync(SRC_DIR)
      .filter((name) => name.startsWith("candidate-") && name.endsWith(".ts"))
      .toSorted();
    expect(files.length).toBeGreaterThanOrEqual(14);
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

  it("keeps non-DOM core source modules off dom/ runtime imports", () => {
    const domDir = join(SRC_DIR, "dom");
    const violations: string[] = [];
    const walk = (dir: string, prefix: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const rel = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
        if (entry.isDirectory()) {
          // dom and svg-live are browser-DOM entrypoints.
          if (rel === "dom" || rel === "svg-live") continue;
          walk(join(dir, entry.name), rel);
          continue;
        }
        if (!entry.name.endsWith(".ts")) continue;
        for (const spec of runtimeImports(rel)) {
          if (!spec.startsWith(".")) continue;
          const target = resolve(dirname(join(SRC_DIR, rel)), spec);
          if (target === domDir || target.startsWith(`${domDir}/`)) {
            violations.push(`${rel} -> ${spec}`);
          }
        }
      }
    };
    walk(SRC_DIR, "");
    expect(violations).toEqual([]);
  });
});
