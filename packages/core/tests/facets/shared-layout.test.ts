/** Panels with the same scales and size share one axis layout. */
import { describe, expect, it } from "bun:test";

import { aes, gg } from "@ggts-sh/spec";

import { FONT_METRICS } from "../../src/layout/font-metrics.ts";
import { MetricsTableMeasurer } from "../../src/layout/measure.ts";
import { runPipeline } from "../../src/pipeline.ts";

const CATEGORIES = 12;
const NCOL = 4;

function barSpec(panels: number, scales: "fixed" | "free") {
  const rows = Array.from({ length: panels * CATEGORIES }, (_, row) => ({
    category: `category ${row % CATEGORIES}`,
    panel: `p${String(Math.floor(row / CATEGORIES)).padStart(2, "0")}`,
  }));
  return gg(rows, aes({ x: "category" }))
    .geomBar()
    .facet({ wrap: "panel", ncol: NCOL, scales })
    .spec();
}

/** Category label measurements in one run; the height keeps the cell size close to constant. */
function categoryMeasurements(panels: number): number {
  const metrics = new MetricsTableMeasurer(FONT_METRICS);
  let calls = 0;
  runPipeline(barSpec(panels, "fixed"), {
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
  it("does not measure the axis labels again for each identical panel", () => {
    const one = categoryMeasurements(NCOL);
    expect(one).toBeGreaterThan(0);
    expect(categoryMeasurements(NCOL * 6)).toBeLessThan(one * 2);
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
