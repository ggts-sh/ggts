/** Panels with the same scales and size share one axis layout. */
import { describe, expect, it, spyOn } from "bun:test";

import { aes, gg } from "@ggts-sh/spec";

import { FONT_METRICS } from "../../src/layout/font-metrics.ts";
import { MetricsTableMeasurer } from "../../src/layout/measure.ts";
import { runPipeline } from "../../src/pipeline.ts";

const CATEGORIES = 12;
const NCOL = 4;

type FacetScales = "fixed" | "free_x" | "free_y" | "free";

/** The y range differs in each panel, and the width of its labels only a little. */
function barSpec(panels: number, scales: FacetScales) {
  const rows = Array.from({ length: panels * CATEGORIES }, (_, row) => ({
    category: `category ${row % CATEGORIES}`,
    panel: `p${String(Math.floor(row / CATEGORIES)).padStart(2, "0")}`,
    value: 1000 + row,
  }));
  return gg(rows, aes({ x: "category", y: "value" }))
    .geomCol()
    .facet({ wrap: "panel", ncol: NCOL, scales })
    .spec();
}

/** Category label measurements in one run; the height keeps the cell size close to constant. */
function categoryMeasurements(panels: number, scales: FacetScales): number {
  const metrics = new MetricsTableMeasurer(FONT_METRICS);
  let calls = 0;
  runPipeline(barSpec(panels, scales), {
    width: 800,
    height: 220 * (panels / NCOL),
    measureText: {
      measureWidth: (text, fontSize) => {
        if (text.startsWith("category")) calls++;
        return metrics.measureWidth(text, fontSize);
      },
      measureHeight: (fontSize) => metrics.measureHeight(fontSize),
    },
  });
  return calls;
}

describe("shared facet layout", () => {
  for (const scales of ["fixed", "free_x", "free_y", "free"] as const) {
    it(`does not measure equal category labels again for each panel with ${scales} scales`, () => {
      const one = categoryMeasurements(NCOL, scales);
      expect(one).toBeGreaterThan(0);
      // The width of the y labels changes the length of x a little, so a few lengths occur.
      expect(categoryMeasurements(NCOL * 6, scales)).toBeLessThan(one * 3);
    });
  }

  it("measures each shortened label once for all panels and layout passes", () => {
    const spec = barSpec(NCOL * 6, "free");
    for (const row of (spec.data as { values: { category: string }[] }).values)
      row.category += " with a long name that no panel can show in full";
    const metrics = new MetricsTableMeasurer(FONT_METRICS);
    const shortened: string[] = [];
    runPipeline(spec, {
      width: 800,
      height: 1320,
      measureText: {
        measureWidth: (text, fontSize) => {
          if (text.endsWith("…")) shortened.push(text);
          return metrics.measureWidth(text, fontSize);
        },
        measureHeight: (fontSize) => metrics.measureHeight(fontSize),
      },
    });
    expect(shortened.length).toBeGreaterThan(0);
    expect(shortened).toHaveLength(new Set(shortened).size);
  });

  it("does not measure equal time and number labels again for each panel with free scales", () => {
    const labelMeasurements = (panels: number) => {
      const rows = Array.from({ length: panels * 6 }, (_, row) => ({
        day: `2024-0${(row % 6) + 1}-01`,
        value: (row % 6) * 1000,
        panel: `p${String(Math.floor(row / 6)).padStart(2, "0")}`,
      }));
      const metrics = new MetricsTableMeasurer(FONT_METRICS);
      let calls = 0;
      runPipeline(
        gg(rows, aes({ x: "day", y: "value" }))
          .geomLine()
          .facet({ wrap: "panel", ncol: NCOL, scales: "free" })
          .spec(),
        {
          width: 800,
          height: 220 * (panels / NCOL),
          measureText: {
            measureWidth: (text, fontSize) => {
              if (!text.startsWith("p")) calls++;
              return metrics.measureWidth(text, fontSize);
            },
            measureHeight: (fontSize) => metrics.measureHeight(fontSize),
          },
        },
      );
      return calls;
    };
    const one = labelMeasurements(NCOL);
    expect(one).toBeGreaterThan(0);
    // The scene measures the six y labels of each panel once more to place them.
    expect(labelMeasurements(NCOL * 6)).toBeLessThanOrEqual(one + NCOL * 5 * 6);
  });

  for (const [name, radial] of [
    ["free scales that repeat after other panels", false],
    ["fixed scales under radial coordinates that do not expand", true],
  ] as const) {
    it(`does not format the ticks of equal date axes again for ${name}`, () => {
      const formatted = (panels: number) => {
        const rows = Array.from({ length: panels * 6 }, (_, row) => ({
          day: `${radial ? 2024 : 2024 - (Math.floor(row / 6) % NCOL)}-0${(row % 6) + 1}-01T00:00:00`,
          value: row % 6,
          panel: `p${String(Math.floor(row / 6)).padStart(2, "0")}`,
        }));
        const plot = gg(rows, aes({ x: "day", y: "value" }))
          .geomLine()
          .scales({ x: { type: "time", timezone: "America/New_York" } })
          .facet({ wrap: "panel", ncol: NCOL, scales: radial ? "fixed" : "free_x" });
        const spec = (radial ? plot.coordRadial({ expand: false }) : plot).spec();
        const formats = spyOn(Intl.DateTimeFormat.prototype, "formatToParts");
        try {
          runPipeline(spec, { width: 800, height: 220 * (panels / NCOL) });
          return formats.mock.calls.length;
        } finally {
          formats.mockRestore();
        }
      };
      const few = formatted(NCOL);
      expect(few).toBeGreaterThan(0);
      expect(formatted(NCOL * 6)).toBe(few);
    });
  }

  it("does not compare the domain of each free panel with those of all other panels", () => {
    const comparisons = (panels: number) => {
      const spec = barSpec(panels, "free");
      const is = spyOn(Object, "is");
      try {
        runPipeline(spec, { width: 800, height: 220 * (panels / NCOL) });
        return is.mock.calls.length;
      } finally {
        is.mockRestore();
      }
    };
    const few = comparisons(NCOL * 5);
    expect(few).toBeGreaterThan(0);
    expect(comparisons(NCOL * 20)).toBeLessThan(few * 5);
  });

  // Fixed scales draw the x axis below the last row only.
  for (const [scales, panels] of [
    ["fixed", [4, 5, 6, 7]],
    ["free", [0, 1, 2, 3, 4, 5, 6, 7]],
  ] as const) {
    it(`gives each panel its own guide plan with ${scales} scales`, () => {
      const { guidePlans } = runPipeline(barSpec(8, scales), { width: 800, height: 500 });
      const x = guidePlans.flatMap((plan) =>
        plan.type === "axis" && plan.aesthetic === "x" ? [plan] : [],
      );
      expect(x.map((plan) => plan.panelIndex)).toEqual([...panels]);
      expect(x.map((plan) => plan.id)).toEqual(panels.map((panel) => `axis:x:panel:${panel}`));
    });
  }
});
