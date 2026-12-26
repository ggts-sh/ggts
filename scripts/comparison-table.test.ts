/**
 * "Why ggts?" capability table in README.md.
 *
 * Matches the four-library SVG benchmark cohort (ggts, TanStack, Unovis,
 * LayerCake). Peer cells lock the researched verdicts against
 * @tanstack/charts@0.14, @unovis/svelte@1.6, and layercake@10.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");

const LIBS = ["ggts", "TanStack", "Unovis", "LayerCake"] as const;

const EXPECTED_ROWS: readonly { feature: string; cells: readonly string[] }[] = [
  { feature: "Headless SVG (no DOM)", cells: ["Yes", "Yes", "No", "Opt-in"] },
  { feature: "Portable JSON spec + schema", cells: ["Yes", "No", "No", "No"] },
  { feature: "CLI validator + renderer", cells: ["Yes", "No", "No", "No"] },
  { feature: "Agent skill", cells: ["Yes", "Yes", "No", "No"] },
  { feature: "Automatic temporal detection", cells: ["Yes", "No", "No", "No"] },
  { feature: "Built-in interactions", cells: ["Yes", "Yes", "Partial", "No"] },
  { feature: "ggplot2 grammar", cells: ["Yes", "No", "No", "No"] },
  { feature: "Scale, axis & coord control", cells: ["Yes", "Yes", "Yes", "Via D3"] },
];

function parseReadmeTable(markdown: string): {
  headers: readonly string[];
  rows: readonly { feature: string; cells: readonly string[] }[];
} {
  const section = markdown.split("## Why ggts?")[1]?.split("\n## ")[0];
  if (section === undefined) throw new Error("README.md is missing ## Why ggts?");
  const lines = section
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|"));
  const headerLine = lines[0];
  const body = lines.slice(2);
  if (headerLine === undefined || body.length === 0) {
    throw new Error("README.md comparison table is missing");
  }
  const headers = headerLine
    .split("|")
    .slice(1, -1)
    .map((col) => col.trim());
  const rows = body.map((line) => {
    const cols = line
      .split("|")
      .slice(1, -1)
      .map((col) => col.trim());
    const feature = (cols[0] ?? "").replaceAll("*", "");
    return { feature, cells: cols.slice(1) };
  });
  return { headers, rows };
}

describe("README Why ggts? table", () => {
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  const table = parseReadmeTable(readme);

  it("matches the four-library peer cohort and drops SveltePlot, bundle size, and API stability", () => {
    expect(table.headers).toEqual(["Capability", ...LIBS]);
    expect(readme).not.toContain("SveltePlot");
    expect(table.rows.some((r) => r.feature.startsWith("Bundle size"))).toBe(false);
    expect(table.rows.some((r) => r.feature.startsWith("API stability"))).toBe(false);
    for (const row of table.rows) {
      for (const cell of row.cells) {
        expect(cell).not.toMatch(/✅|⚠️|❌/);
      }
    }
  });

  it("locks the expected capability matrix for every peer", () => {
    expect(table.rows).toEqual(EXPECTED_ROWS);
  });
});
