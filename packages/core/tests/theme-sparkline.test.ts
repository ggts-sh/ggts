/**
 * sparkline theme (#2093): chrome-free tokens, compact collapsed layout margins,
 * optional x label band, and preserved compact flag through object overrides.
 */
import { aes, gg, THEME_NAMES } from "@ggts-sh/spec";
import { describe, expect, it } from "bun:test";

import { runPipeline } from "../src/pipeline.ts";
import { renderToSVGString } from "../src/render-svg-full.ts";
import { BUILTIN_THEMES, resolveTheme } from "../src/theme.ts";

const rows = [
  { x: 1, y: 1 },
  { x: 2, y: 3 },
  { x: 3, y: 2 },
];

type SparklineTheme = "sparkline" | { name: "sparkline"; ink?: string; labelsX?: boolean };

function sparklineSpec(theme: SparklineTheme) {
  return gg(rows, aes({ x: "x", y: "y" }))
    .geomLine()
    .geomPoint({ size: 2 })
    .theme(theme)
    .labs({ x: "", y: "" })
    .spec();
}

describe("sparkline theme registry (#2093)", () => {
  it('registers "sparkline" before "test" in THEME_NAMES and BUILTIN_THEMES', () => {
    expect(THEME_NAMES).toContain("sparkline");
    expect(THEME_NAMES.indexOf("sparkline")).toBeLessThan(THEME_NAMES.indexOf("test"));
    expect(BUILTIN_THEMES.sparkline).toBeDefined();
    expect(resolveTheme("sparkline")).toBe(BUILTIN_THEMES.sparkline);
  });

  it("ships chrome-free tokens and an internal compact-layout token", () => {
    const t = resolveTheme("sparkline");
    expect(t.paper).toBe("none");
    expect(t.panel).toBe("none");
    expect(t.grid).toBe("none");
    expect(t.gridWidth).toBe(0);
    expect(t.gridX).toBe(false);
    expect(t.gridY).toBe(false);
    expect(t.showPanelBorder).toBe(false);
    expect(t.axisLineX).toBe(false);
    expect(t.axisLineY).toBe(false);
    expect(t.ticksX).toBe(false);
    expect(t.ticksY).toBe(false);
    expect(t.labelsX).toBe(false);
    expect(t.labelsY).toBe(false);
    expect(t.tickLength).toBe(0);
    expect(t.compactLayout).toBe(true);
  });

  it("preserves compactLayout through theme object overrides", () => {
    const t = resolveTheme({ name: "sparkline", ink: "#123456" });
    expect(t.ink).toBe("#123456");
    expect(t.compactLayout).toBe(true);
  });
});

describe("sparkline compact layout (#2093)", () => {
  for (const [label, theme, size] of [
    ["named 140x56", "sparkline", { width: 140, height: 56 }],
    ["object 160x64", { name: "sparkline", ink: "#123456" }, { width: 160, height: 64 }],
  ] as const) {
    it(`${label} fills the viewport with no chrome and minimal margins`, () => {
      const spec = sparklineSpec(theme);
      const model = runPipeline(spec, size);
      const panel = model.scene.panels[0]!;
      expect(panel.x).toBeCloseTo(0);
      expect(panel.y).toBeCloseTo(0);
      expect(panel.width).toBe(size.width);
      expect(panel.height).toBe(size.height);
      for (const tick of [...(panel.axisX ?? []), ...(panel.axisY ?? [])]) {
        expect(tick.showLabel).toBe(false);
      }

      const svg = renderToSVGString(spec, size);
      expect(svg).not.toContain("gg-axis-line");
      expect(svg).not.toContain("gg-panel-border");
      expect(svg).not.toContain('class="gg-paper"');
      for (const group of svg.match(/<g class="gg-grid"[^>]*>[\s\S]*?<\/g>/g) ?? []) {
        expect(group).not.toContain("<line");
      }
      for (const group of svg.match(/<g class="gg-tick[^"]*"[^>]*>[\s\S]*?<\/g>/g) ?? []) {
        expect(group).not.toContain("<line");
        expect(group).not.toContain("<text");
      }
    });
  }

  it("labelsX:true reserves only the measured bottom x-label band", () => {
    const size = { width: 140, height: 56 };
    const spec = sparklineSpec({ name: "sparkline", labelsX: true });
    const model = runPipeline(spec, size);
    const panel = model.scene.panels[0]!;
    expect(panel.x).toBeCloseTo(0);
    expect(panel.y).toBeCloseTo(0);
    // Visible x tick labels may reserve the terminal label's half-width at the
    // right edge, but no general outer margin returns.
    expect(panel.width).toBeLessThanOrEqual(size.width);
    expect(panel.width).toBeGreaterThanOrEqual(size.width - 20);
    // Compact bottom band stays small and never collapses the panel.
    expect(panel.height).toBeLessThan(size.height);
    expect(panel.height).toBeGreaterThanOrEqual(size.height - 24);
    const xTicks = panel.axisX ?? [];
    expect(xTicks.some((tick) => tick.showLabel === true)).toBe(true);
    for (const tick of panel.axisY ?? []) {
      expect(tick.showLabel).toBe(false);
    }

    const svg = renderToSVGString(spec, size);
    expect(svg).not.toContain("gg-axis-line");
    expect(svg).not.toContain("gg-panel-border");
  });

  it("measures temporal endpoint labels against compact tick chrome", () => {
    const model = runPipeline(
      gg(
        [
          { year: "1975-01-01", value: 3 },
          { year: "2025-01-01", value: 9 },
        ],
        aes({ x: "year", y: "value" }),
      )
        .geomLine()
        .scales({ x: { type: "time", breaks: "endpoints", dateLabels: "%Y" } })
        .theme({ name: "sparkline", labelsX: true })
        .labs({ title: "Trend", x: "", y: "" })
        .spec(),
      { width: 160, height: 64 },
    );
    expect(
      model.scaleDiagnostics.some(
        (diagnostic) => diagnostic.code === "temporal-label-margin-overflow",
      ),
    ).toBe(false);
  });
});
