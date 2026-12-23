import { describe, expect, it } from "bun:test";

import { runPipeline } from "../src/pipeline.ts";
import { renderToSVGString } from "../src/render-svg-full.ts";
import type { SpecInput } from "@ggts-sh/spec";

const rows = [
  { category: "Resolución", count: 9000 },
  { category: "Corrección (errores o erratas)", count: 3200 },
  { category: "Sentencia", count: 2800 },
  { category: "Orden", count: 2500 },
  { category: "Otro", count: 900 },
];
const spec: SpecInput = {
  data: { values: rows },
  layers: [{ geom: "col", aes: { x: { field: "category" }, y: { field: "count" } } }],
  labs: { x: "Tipo de resolución" },
};

const dailyRows = Array.from({ length: 2555 }, (_, i) => ({
  day: new Date(Date.UTC(2020, 0, i + 1)).toISOString().slice(0, 10),
  count: 1,
}));

describe("band label rendering (#387)", () => {
  it("wraps long categorical x labels into <tspan> lines at a readable width", () => {
    const svg = renderToSVGString(spec, { width: 560, height: 300 });
    // The longest label wraps into two tspan lines; no rotation on the x ticks.
    expect(svg).toContain("<tspan");
    expect(svg).not.toContain("rotate(-45)");
    // x ticks are not rotated (only the y-axis title carries rotate(-90)).
    const xTickRotate = svg.match(/translate\([\d.]+,0\)[^>]*>[^<]*<text transform="translate\(0/);
    expect(xTickRotate).toBeNull();
  });

  it("rotates x labels at narrow width and pushes the axis title below them", () => {
    const svg = renderToSVGString(spec, { width: 240, height: 300 });
    // Prefer −45° when parallel baselines clear (not −90 merely because an AABB
    // overlaps the neighbour column). Still rotated + end-anchored.
    expect(svg).toContain('rotate(-45)" text-anchor="end"');
    expect(svg).not.toContain('rotate(-90)" text-anchor="end"');
    // The x-axis title clears the rotated label band (offset well past the fixed 32).
    const title = svg.match(/class="gg-axis-title"[^>]*y="([\d.]+)"/);
    expect(title).not.toBeNull();
  });

  it("wrap-then−45° emits multi-line rotated tspans for the multi-word outlier (#637)", () => {
    // 240px: plain wrap fails; hybrid balances the long label onto 2 lines at −45°.
    const svg = renderToSVGString(spec, { width: 240, height: 300 });
    expect(svg).toContain('rotate(-45)" text-anchor="end"');
    // Hybrid path: rotated <text> contains <tspan> children (not a single glyph run).
    const rotatedWithTspans = svg.match(/rotate\(-45\)"[^>]*>[\s\S]*?<tspan[\s\S]*?<\/text>/);
    expect(rotatedWithTspans).not.toBeNull();
    expect(svg).toContain("Corrección");
    expect(svg).toContain("(errores o erratas)");
    expect(svg).not.toContain("Corrección (errores o err…");
  });

  it("thins band grids, tick chrome, and accessible titles together (#1922)", () => {
    const denseSpec: SpecInput = {
      data: { values: dailyRows },
      layers: [{ geom: "col", aes: { x: { field: "day" }, y: { field: "count" } } }],
    };
    const svg = renderToSVGString(denseSpec, { width: 800, height: 400 });
    const tickCount = (svg.match(/<g class="gg-tick/g) ?? []).length;
    const grid = svg.match(/<g class="gg-grid"[\s\S]*?<\/g>/)?.[0] ?? "";
    const gridLineCount = (grid.match(/<line/g) ?? []).length;

    expect(tickCount).toBeGreaterThan(1);
    expect(tickCount).toBeLessThan(100);
    expect(gridLineCount).toBeLessThan(100);
    // Only rendered ticks expose a standalone title; the plot has one root title.
    expect((svg.match(/<title>/g) ?? []).length).toBe(tickCount + 1);
  });

  it("keeps grid and tick chrome when band labels are explicitly hidden", () => {
    const guideCases = [undefined, { x: { type: "axis", showLabels: false } }] as const;
    for (const guides of guideCases) {
      const hiddenLabelsSpec: SpecInput = {
        data: { values: rows },
        layers: [{ geom: "col", aes: { x: { field: "category" }, y: { field: "count" } } }],
        scales: { x: { type: "band", guide: { mode: "off" } } },
        ...(guides !== undefined && { guides }),
      };
      const panel = runPipeline(hiddenLabelsSpec, { width: 480, height: 300 }).scene.panels[0];

      expect(panel?.axisX).toHaveLength(rows.length);
      expect(panel?.axisX?.every((tick) => tick.label === "")).toBe(true);
      expect(panel?.grid.x).toHaveLength(rows.length);
    }
  });

  it.each([
    ["mode wrap", { mode: "wrap", wrap: 2 }],
    ["an explicit wrap line budget", { wrap: 2 }],
  ] as const)("wraps native vertical band labels with %s (#2190)", (_name, guide) => {
    const verticalSpec: SpecInput = {
      data: {
        values: [
          { category: "Long category label requiring two lines", value: 42 },
          { category: "Another long category label for vertical band wrap", value: 27 },
        ],
      },
      layers: [{ geom: "point", aes: { x: { field: "value" }, y: { field: "category" } } }],
      scales: { y: { type: "band", guide } },
    };
    const scene = runPipeline(verticalSpec, { width: 420, height: 300 }).scene;
    const ticks = scene.panels[0]?.axisY ?? [];

    expect(ticks.some((tick) => (tick.lines?.length ?? 1) > 1)).toBe(true);
    expect(ticks.every((tick) => !tick.label.includes("…"))).toBe(true);
    expect(renderToSVGString(verticalSpec, { width: 420, height: 300 })).toContain("<tspan");
  });

  it("wraps a categorical x axis after coord_flip (#2190)", () => {
    const flippedSpec: SpecInput = {
      data: {
        values: [
          { category: "Long category label requiring two lines", value: 42 },
          { category: "Another long category label for vertical band wrap", value: 27 },
        ],
      },
      layers: [{ geom: "col", aes: { x: { field: "category" }, y: { field: "value" } } }],
      scales: { x: { type: "band", guide: { mode: "wrap", wrap: 2 } } },
      coord: { type: "flip" },
    };
    const ticks = runPipeline(flippedSpec, { width: 420, height: 300 }).scene.panels[0]?.axisY;

    expect(ticks?.some((tick) => (tick.lines?.length ?? 1) > 1)).toBe(true);
    expect(renderToSVGString(flippedSpec, { width: 420, height: 300 })).toContain("<tspan");
  });

  it("keeps single-line rendering unchanged for short labels", () => {
    const shortSpec: SpecInput = {
      data: {
        values: [
          { c: "IT", n: 1 },
          { c: "HR", n: 2 },
          { c: "Ops", n: 3 },
        ],
      },
      layers: [{ geom: "col", aes: { x: { field: "c" }, y: { field: "n" } } }],
    };
    const svg = renderToSVGString(shortSpec, { width: 480, height: 300 });
    expect(svg).not.toContain("<tspan");
    expect(svg).not.toContain("rotate(-45)");
    expect(svg).not.toContain('rotate(-90)" text-anchor="end"');
  });
});
