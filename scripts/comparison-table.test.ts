/**
 * "Why ggts?" capability table in README.md.
 *
 * Matches the four-library SVG benchmark cohort (ggts, TanStack, Unovis,
 * LayerCake). TanStack cells are locked to the capability verdicts researched
 * against @tanstack/charts@0.14 (renderChartSvg + shipped skills; no JSON
 * schema, no CLI, no automatic time scale, not a ggplot2 grammar).
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");

const LIBS = ["ggts", "TanStack", "Unovis", "LayerCake"] as const;

function parseReadmeTable(markdown: string): {
  headers: string[];
  rows: { feature: string; cells: string[] }[];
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

function tableCell(
  table: ReturnType<typeof parseReadmeTable>,
  feature: string,
  lib: (typeof LIBS)[number],
): string {
  const row = table.rows.find((r) => r.feature.startsWith(feature));
  if (row === undefined) throw new Error(`missing row ${feature}`);
  const index = table.headers.indexOf(lib);
  const found = row.cells[index - 1];
  if (found === undefined) throw new Error(`missing ${lib} cell for ${feature}`);
  return found;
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

  it("records verified capability verdicts for every peer", () => {
    expect(tableCell(table, "Headless SVG", "ggts")).toBe("Yes");
    expect(tableCell(table, "Headless SVG", "TanStack")).toBe("Yes");
    expect(tableCell(table, "Headless SVG", "Unovis")).toBe("No");
    expect(tableCell(table, "Headless SVG", "LayerCake")).toBe("Opt-in");

    expect(tableCell(table, "Portable JSON spec + schema", "ggts")).toBe("Yes");
    expect(tableCell(table, "Portable JSON spec + schema", "TanStack")).toBe("No");
    expect(tableCell(table, "Portable JSON spec + schema", "Unovis")).toBe("No");
    expect(tableCell(table, "Portable JSON spec + schema", "LayerCake")).toBe("No");

    expect(tableCell(table, "CLI validator + renderer", "ggts")).toBe("Yes");
    expect(tableCell(table, "CLI validator + renderer", "TanStack")).toBe("No");
    expect(tableCell(table, "CLI validator + renderer", "Unovis")).toBe("No");
    expect(tableCell(table, "CLI validator + renderer", "LayerCake")).toBe("No");

    expect(tableCell(table, "Agent skill", "ggts")).toBe("Yes");
    expect(tableCell(table, "Agent skill", "TanStack")).toBe("Yes");
    expect(tableCell(table, "Agent skill", "Unovis")).toBe("No");
    expect(tableCell(table, "Agent skill", "LayerCake")).toBe("No");

    expect(tableCell(table, "Automatic temporal detection", "ggts")).toBe("Yes");
    expect(tableCell(table, "Automatic temporal detection", "TanStack")).toBe("No");
    expect(tableCell(table, "Automatic temporal detection", "Unovis")).toBe("No");
    expect(tableCell(table, "Automatic temporal detection", "LayerCake")).toBe("No");

    expect(tableCell(table, "Built-in interactions", "ggts")).toBe("Yes");
    expect(tableCell(table, "Built-in interactions", "TanStack")).toBe("Yes");
    expect(tableCell(table, "Built-in interactions", "Unovis")).toBe("Partial");
    expect(tableCell(table, "Built-in interactions", "LayerCake")).toBe("No");

    expect(tableCell(table, "ggplot2 grammar", "ggts")).toBe("Yes");
    expect(tableCell(table, "ggplot2 grammar", "TanStack")).toBe("No");
    expect(tableCell(table, "ggplot2 grammar", "Unovis")).toBe("No");
    expect(tableCell(table, "ggplot2 grammar", "LayerCake")).toBe("No");

    expect(tableCell(table, "Scale, axis & coord control", "ggts")).toBe("Yes");
    expect(tableCell(table, "Scale, axis & coord control", "TanStack")).toBe("Yes");
    expect(tableCell(table, "Scale, axis & coord control", "Unovis")).toBe("Yes");
    expect(tableCell(table, "Scale, axis & coord control", "LayerCake")).toBe("Via D3");
  });
});
