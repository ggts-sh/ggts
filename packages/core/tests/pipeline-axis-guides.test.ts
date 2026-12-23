import { describe, expect, it } from "bun:test";

import { aes, gg, guideAxis, guideNone } from "@ggts-sh/spec";

import { runPipeline } from "../src/pipeline.js";

import { renderToSVGString } from "../src/render-svg-full.js";

const rows = [
  { x: 1, y: 2, region: "North" },
  { x: 2, y: 4, region: "South" },
  { x: 3, y: 3, region: "North" },
];

describe("responsive guide planning", () => {
  it("applies axis title/tick/label presentation and axis suppression without changing scale plans", () => {
    const styled = runPipeline(
      gg(rows, aes({ x: "x", y: "y" }))
        .geomPoint()
        .guides({ x: guideAxis({ title: "Observation", showTicks: false, showLabels: false }) })
        .spec(),
      { width: 640, height: 360 },
    );
    expect(styled.scene.axes.x.title).toBe("Observation");
    expect(styled.scene.panels[0]?.axisX?.every((tick) => tick.showTick === false)).toBe(true);
    expect(styled.scene.panels[0]?.axisX?.every((tick) => tick.showLabel === false)).toBe(true);
    expect(styled.guidePlans.some((plan) => plan.type === "axis" && plan.aesthetic === "x")).toBe(
      true,
    );
    const hidden = runPipeline(
      gg(rows, aes({ x: "x", y: "y" }))
        .geomPoint()
        .guides({ x: guideNone() })
        .spec(),
      { width: 640, height: 360 },
    );
    expect(hidden.scene.panels[0]?.axisX).toBeNull();
    expect(hidden.scene.axes.x.title).toBe("");
  });

  it("preserves a scale-local band label mode when a top-level axis guide only adds appearance", () => {
    const categories = [
      { category: "A deliberately long northern category", y: 1 },
      { category: "A deliberately long southern category", y: 2 },
    ];
    const result = runPipeline(
      gg(categories, aes({ x: "category", y: "y" }))
        .geomPoint()
        .scales({ x: { type: "band", guide: { mode: "wrap", wrap: 3 } } })
        .guides({ x: guideAxis({ title: "Category" }) })
        .spec(),
      { width: 280, height: 300 },
    );
    const plan = result.guidePlans.find(
      (candidate) => candidate.type === "axis" && candidate.aesthetic === "x",
    );
    expect(plan?.type).toBe("axis");
    if (plan?.type !== "axis") return;
    expect(plan.bandLabelMode).toBe("wrapped");
    expect(plan.bandLabelAuthorPinned).toBe(true);
  });

  it("keeps rendered label offsets aligned when axis tick marks are hidden", () => {
    const spec = gg(rows, aes({ x: "x", y: "y" }))
      .geomPoint()
      .theme({ name: "light", ticksX: true, ticksY: true, tickLength: 8 })
      .guides({
        x: guideAxis({ showTicks: false, showLabels: true }),
        y: guideAxis({ showTicks: false, showLabels: true }),
      })
      .spec();
    const svg = renderToSVGString(spec, { width: 640, height: 360 });
    expect(svg).toMatch(/gg-axis-x[\s\S]*?<text y="3"/);
    expect(svg).toMatch(/gg-axis-y[\s\S]*?<text x="-3"/);
  });

  it("suppresses band-label diagnostics and presentation plans when labels are hidden", () => {
    const categories = [
      { category: "A deliberately long northern category", y: 1 },
      { category: "A deliberately long southern category", y: 2 },
    ];
    const result = runPipeline(
      gg(categories, aes({ x: "category", y: "y" }))
        .geomPoint()
        .scales({ x: { type: "band" } })
        .guides({ x: guideAxis({ showLabels: false }) })
        .spec(),
      { width: 280, height: 300 },
    );
    const plan = result.guidePlans.find(
      (candidate) => candidate.type === "axis" && candidate.aesthetic === "x",
    );
    expect(plan?.type).toBe("axis");
    if (plan?.type !== "axis") return;
    expect(plan.degraded).toEqual([]);
    expect(plan.bandLabelMode).toBeUndefined();
    expect(result.advisories.filter(({ code }) => code.startsWith("band-label"))).toEqual([]);
    expect(result.scaleDiagnostics.filter(({ code }) => code.startsWith("band-label"))).toEqual([]);
  });

  it("renders explicit band-axis ellipsis without wrapping or rotation", () => {
    const categories = [
      { category: "A deliberately long northern category", y: 1 },
      { category: "A deliberately long southern category", y: 2 },
    ];
    const result = runPipeline(
      gg(categories, aes({ x: "category", y: "y" }))
        .geomPoint()
        .scales({ x: { type: "band" } })
        .guides({ x: guideAxis({ collision: "ellipsis" }) })
        .spec(),
      { width: 220, height: 300 },
    );
    const plan = result.guidePlans.find(
      (candidate) => candidate.type === "axis" && candidate.aesthetic === "x",
    );
    expect(plan?.type).toBe("axis");
    if (plan?.type !== "axis") return;
    expect(plan.bandLabelMode).toBe("single-line");
    expect(result.scene.axes.x.ticks.some((tick) => tick.label.endsWith("…"))).toBe(true);
    expect(
      result.scene.axes.x.ticks.every(
        (tick) => tick.lines === undefined && tick.angle === undefined && tick.fullLabel.length > 0,
      ),
    ).toBe(true);
  });

  it("restores complete unwrapped axis labels when collision:preserve is explicit", () => {
    const categories = [
      { category: "A deliberately long northern category", y: 1 },
      { category: "A deliberately long southern category", y: 2 },
    ];
    const build = gg(categories, aes({ x: "category", y: "y" }))
      .geomPoint()
      .scales({ x: { type: "band" } });
    const automatic = runPipeline(build.spec(), { width: 280, height: 300 });
    const result = runPipeline(build.guides({ x: guideAxis({ collision: "preserve" }) }).spec(), {
      width: 280,
      height: 300,
    });
    expect(
      result.scene.axes.x.ticks.every(
        (tick) =>
          tick.label === tick.fullLabel && tick.lines === undefined && tick.angle === undefined,
      ),
    ).toBe(true);
    expect(result.scene.panels[0]!.x).toBeGreaterThan(automatic.scene.panels[0]!.x);
  });

  it("does not leak the auto wrap/rotate band plan into collision:preserve diagnostics", () => {
    const categories = [
      { category: "A deliberately long northern category", y: 1 },
      { category: "A deliberately long southern category", y: 2 },
    ];
    const build = gg(categories, aes({ x: "category", y: "y" }))
      .geomPoint()
      .scales({ x: { type: "band" } })
      .labs({ x: "Category" });
    // At this width, automatic layout must escalate to wrap or rotate.
    const automatic = runPipeline(build.spec(), { width: 280, height: 300 });
    const automaticPlan = automatic.guidePlans.find(
      (candidate) => candidate.type === "axis" && candidate.aesthetic === "x",
    );
    expect(automaticPlan?.type === "axis" && automaticPlan.bandLabelMode).not.toBe("single-line");

    const result = runPipeline(build.guides({ x: guideAxis({ collision: "preserve" }) }).spec(), {
      width: 280,
      height: 300,
    });
    const plan = result.guidePlans.find(
      (candidate) => candidate.type === "axis" && candidate.aesthetic === "x",
    );
    expect(plan?.type).toBe("axis");
    if (plan?.type !== "axis") return;
    // The rendered labels are always single-line full text (presentForLayout), so
    // the guide plan must say so too — not the auto wrap/rotate plan that never renders.
    expect(plan.bandLabelMode).toBe("single-line");
    expect(result.scene.axes.x.titleOffset).toBeUndefined();
    expect(result.advisories.filter(({ code }) => code.startsWith("band-labels-"))).toEqual([]);
  });

  it("does not report a truncated guide-plan label for an overhanging preserve end category", () => {
    const categories = [
      { category: "A", y: 1 },
      {
        category:
          "A dramatically longer end-of-axis category label that overhangs far past the panel edge",
        y: 2,
      },
    ];
    const result = runPipeline(
      gg(categories, aes({ x: "category", y: "y" }))
        .geomPoint()
        .scales({ x: { type: "band" } })
        .guides({ x: guideAxis({ collision: "preserve" }) })
        .spec(),
      { width: 300, height: 300 },
    );
    const plan = result.guidePlans.find(
      (candidate) => candidate.type === "axis" && candidate.aesthetic === "x",
    );
    expect(plan?.type).toBe("axis");
    if (plan?.type !== "axis") return;
    // The guide plan must report the SAME labels actually rendered — full text,
    // not the end-cap truncated ellipsis that only the pinned-single planner emits.
    expect(plan.ticks.map((tick) => tick.label)).toEqual(
      result.scene.axes.x.ticks.map((tick) => tick.label),
    );
    expect(plan.marginOverflow).toBe(false);
    expect(plan.degraded).not.toContain("band-label-margin-overflow");
  });

  it("reclaims tick-label margins and diagnostics for hidden axes", () => {
    const categories = [
      { category: "A deliberately long northern category", y: 1 },
      { category: "A deliberately long southern category", y: 2 },
    ];
    const build = gg(categories, aes({ x: "category", y: "y" }))
      .geomPoint()
      .scales({ x: { type: "band" } });
    const visible = runPipeline(build.spec(), { width: 280, height: 300 });
    const hidden = runPipeline(build.guides({ x: guideNone() }).spec(), {
      width: 280,
      height: 300,
    });
    expect(hidden.scene.panels[0]!.height).toBeGreaterThan(visible.scene.panels[0]!.height);
    expect(hidden.warnings.filter((warning) => warning.code.startsWith("band-label"))).toEqual([]);
  });
});

describe("vertical band guide planning (#1846)", () => {
  const categoryRows = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ category: `Category ${i}`, value: i + 1 }));

  it("plans and diagnoses density thinning on a categorical y axis", () => {
    const result = runPipeline(
      gg(categoryRows(20), aes({ x: "value", y: "category" }))
        .geomPoint()
        .scales({ y: { type: "band" } })
        .spec(),
      { width: 640, height: 200 },
    );
    const plan = result.guidePlans.find(
      (candidate) => candidate.type === "axis" && candidate.aesthetic === "y",
    );
    expect(plan?.type).toBe("axis");
    if (plan?.type !== "axis") return;
    expect(plan.bandLabelMode).toBe("single-line");
    expect(plan.degraded).toContain("band-label-overlap");
    expect(plan.ticks.filter((tick) => tick.label !== "").length).toBeLessThan(20);
    expect(result.scene.axes.y.ticks.filter((tick) => tick.label !== "").length).toBeLessThan(20);
    const diagnostic = result.scaleDiagnostics.find(
      (candidate) => candidate.code === "band-label-overlap" && candidate.path === "/scales/y",
    );
    expect(diagnostic?.problem).toMatch(/thinned/i);
    expect(diagnostic?.fixes.some((fix) => fix.description.includes("guide.mode"))).toBe(true);
  });

  it("plans the flipped categorical x axis on its vertical display", () => {
    const result = runPipeline(
      gg(categoryRows(20), aes({ x: "category", y: "value" }))
        .geomPoint()
        .scales({ x: { type: "band" } })
        .coordFlip()
        .spec(),
      { width: 640, height: 200 },
    );
    const plan = result.guidePlans.find(
      (candidate) => candidate.type === "axis" && candidate.aesthetic === "x",
    );
    expect(plan?.type).toBe("axis");
    if (plan?.type !== "axis") return;
    expect(plan.bandLabelMode).toBe("single-line");
    expect(plan.degraded).toContain("band-label-overlap");
    expect(
      result.scaleDiagnostics.some(
        (diagnostic) => diagnostic.code === "band-label-overlap" && diagnostic.path === "/scales/x",
      ),
    ).toBe(true);
  });

  it("keeps every label when the author pins single-line or preserves collisions", () => {
    const build = gg(categoryRows(20), aes({ x: "value", y: "category" }))
      .geomPoint()
      .scales({ y: { type: "band", guide: { mode: "single" } } });
    const pinned = runPipeline(build.spec(), { width: 640, height: 200 });
    const pinnedPlan = pinned.guidePlans.find(
      (candidate) => candidate.type === "axis" && candidate.aesthetic === "y",
    );
    expect(pinnedPlan?.type).toBe("axis");
    if (pinnedPlan?.type !== "axis") return;
    expect(pinnedPlan.bandLabelAuthorPinned).toBe(true);
    expect(pinnedPlan.overlap).toBe(true);
    expect(pinned.scene.axes.y.ticks.every((tick) => tick.label !== "")).toBe(true);

    const preserved = runPipeline(
      build.guides({ y: guideAxis({ collision: "preserve" }) }).spec(),
      { width: 640, height: 200 },
    );
    expect(preserved.scene.axes.y.ticks.every((tick) => tick.label !== "")).toBe(true);
  });

  it("keeps every vertical label under collision:ellipsis and truncates width", () => {
    const longRows = Array.from({ length: 20 }, (_, i) => ({
      category: `A very long category number ${i}`,
      value: i + 1,
    }));
    const result = runPipeline(
      gg(longRows, aes({ x: "value", y: "category" }))
        .geomPoint()
        .scales({ y: { type: "band" } })
        .guides({ y: guideAxis({ collision: "ellipsis" }) })
        .spec(),
      { width: 300, height: 200 },
    );
    expect(result.scene.axes.y.ticks.every((tick) => tick.label !== "")).toBe(true);
    expect(result.scene.axes.y.ticks.some((tick) => tick.label.endsWith("…"))).toBe(true);
  });

  it("flags overlap without thinning fewer than twelve categories", () => {
    const result = runPipeline(
      gg(categoryRows(8), aes({ x: "value", y: "category" }))
        .geomPoint()
        .scales({ y: { type: "band" } })
        .spec(),
      { width: 640, height: 120 },
    );
    const plan = result.guidePlans.find(
      (candidate) => candidate.type === "axis" && candidate.aesthetic === "y",
    );
    expect(plan?.type).toBe("axis");
    if (plan?.type !== "axis") return;
    expect(plan.overlap).toBe(true);
    expect(plan.degraded).toContain("band-label-overlap");
    expect(result.scene.axes.y.ticks.every((tick) => tick.label !== "")).toBe(true);
    const diagnostic = result.scaleDiagnostics.find(
      (candidate) => candidate.code === "band-label-overlap" && candidate.path === "/scales/y",
    );
    expect(diagnostic?.fixes.some((fix) => fix.typescript === ".coordFlip()")).toBe(false);
  });
});

/**
 * #700 — rug plots (vertical rules with only aes.x) train a synthetic y
 * domain of [0, 1] so panel-spanning marks have a range. Without an explicit
 * suppress, that domain renders a full 0.0…1.0 y-axis ladder of meaningless
 * ink. guideNone() on y is the supported way to hide it.
 */
describe("rug plot y-axis suppression (#700)", () => {
  const rugRows = [{ longitude: 18.1 }, { longitude: 22.4 }, { longitude: 29.7 }];

  it("default rug still draws a synthetic 0–1 y tick ladder", () => {
    const result = runPipeline(
      gg(rugRows, aes({ x: "longitude" }))
        .geomRule()
        .spec(),
      { width: 640, height: 400 },
    );
    const labels = (result.scene.panels[0]?.axisY ?? []).map((tick) => tick.label);
    expect(labels).toContain("0.0");
    expect(labels).toContain("1.0");
  });

  it("guides.y = none removes the y axis (panel + scene title)", () => {
    const result = runPipeline(
      gg(rugRows, aes({ x: "longitude" }))
        .geomRule()
        .guides({ y: guideNone() })
        .spec(),
      { width: 640, height: 400 },
    );
    expect(result.scene.panels[0]?.axisY).toBeNull();
    expect(result.scene.axes.y.title).toBe("");
    const svg = renderToSVGString(
      gg(rugRows, aes({ x: "longitude" }))
        .geomRule()
        .guides({ y: guideNone() })
        .spec(),
      { width: 640, height: 400 },
    );
    expect(svg).not.toContain(">0.0</text>");
    expect(svg).not.toContain(">1.0</text>");
    // x axis still present for the distribution
    expect(svg).toMatch(/>1[89]</);
  });

  it("scale-local guide: none also hides the y axis", () => {
    const result = runPipeline(
      gg(rugRows, aes({ x: "longitude" }))
        .geomRule()
        .scales({ y: { guide: guideNone() } })
        .spec(),
      { width: 640, height: 400 },
    );
    expect(result.scene.panels[0]?.axisY).toBeNull();
  });
});

describe("numeric axis locales", () => {
  it("formats default ticks, explicit label formats, and axis readouts with the scale locale", () => {
    const result = runPipeline(
      gg([{ x: 15000, y: 22500.5 }], aes({ x: "x", y: "y" }))
        .geomPoint()
        .scales({
          x: { type: "linear", domain: [0, 30000], breaks: [0, 15000], locale: "de-DE" },
          y: {
            type: "linear",
            domain: [0, 30000],
            breaks: [22500.5],
            labels: ",.1f",
            locale: "es-ES",
          },
        })
        .spec(),
      { width: 640, height: 360 },
    );
    expect(result.scene.axes.x.ticks.map((tick) => tick.label)).toEqual(["0", "15.000"]);
    expect(result.scene.axes.y.ticks.map((tick) => tick.label)).toEqual(["22.500,5"]);
    expect(result.axisFormatters.x(15000)).toBe("15.000");
    expect(result.axisFormatters.y(22500.5)).toBe("22.500,5");
  });

  it("keeps the scale locale when an invalid label format falls back to defaults", () => {
    const result = runPipeline(
      gg([{ x: 15000, y: 1 }], aes({ x: "x", y: "y" }))
        .geomPoint()
        .scales({
          x: {
            type: "linear",
            domain: [0, 30000],
            breaks: [0, 15000],
            labels: "bogus",
            locale: "de-DE",
          },
        })
        .spec(),
      { width: 640, height: 360 },
    );
    expect(result.scene.axes.x.ticks.map((tick) => tick.label)).toEqual(["0", "15.000"]);
    expect(result.axisFormatters.x(15000)).toBe("15.000");
    expect(result.warnings.some((warning) => warning.code === "invalid-label-format")).toBe(true);
  });
});
