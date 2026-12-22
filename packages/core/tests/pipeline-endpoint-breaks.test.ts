/**
 * Endpoint-pinned breaks, includeEndpoints collision dropping, and inward edge anchors.
 */
import { describe, expect, it } from "bun:test";

import { aes, gg } from "@ggts-sh/spec";

import { installTemporal } from "../src/install-temporal.ts";
import { deriveTicks, type DeriveTicksContext } from "../src/layout/layout-derive-ticks.ts";
import type { Domain } from "../src/layout/layout-types.ts";
import { FONT_METRICS } from "../src/layout/font-metrics.ts";
import { MetricsTableMeasurer } from "../src/layout/measure.ts";
import { runPipeline } from "../src/pipeline.ts";
import type { RenderModel } from "../src/pipeline/types-render-model.ts";
import { renderToSVGString } from "../src/render-svg-full.ts";
import { getTemporalRuntime } from "../src/temporal-runtime.ts";

const measurer = new MetricsTableMeasurer(FONT_METRICS);

function horizontalCtx(extentPx = 320): DeriveTicksContext {
  return {
    orient: "horizontal",
    extentPx,
    measurer,
    fontSize: 11,
    marginCapPx: 80,
    orthogonalMarginCapPx: 80,
    orthogonalChromePx: 10,
  };
}

function xAxisGuide(model: RenderModel) {
  const guide = model.guidePlans.find((plan) => plan.type === "axis" && plan.aesthetic === "x");
  if (guide === undefined || guide.type !== "axis") throw new Error("missing x guide plan");
  return guide;
}

describe("endpoint breaks", () => {
  it("renders expanded linear endpoints with inward anchors at 160x64", () => {
    const spec = gg(
      [
        { x: 0, y: 1 },
        { x: 10, y: 2 },
      ],
      aes({ x: "x", y: "y" }),
    )
      .geomPoint()
      .scales({
        x: {
          type: "linear",
          domain: [0, 10],
          expand: { mult: 0.1 },
          breaks: "endpoints",
          labels: ["Start", "LongEnd"],
        },
      })
      .spec();
    const model = runPipeline(spec, { width: 160, height: 64 });
    if (model.scales.x.type === "band") throw new Error("expected continuous x scale");
    const panel = model.scene.panels[0]!;
    const ticks = panel.axisX!;
    expect(ticks.map((tick) => tick.value)).toEqual(model.scales.x.domain);
    expect(ticks.map((tick) => tick.label)).toEqual(["Start", "LongEnd"]);
    expect(ticks[0]!.pos).toBeCloseTo(0, 6);
    expect(ticks.at(-1)!.pos).toBeCloseTo(panel.width, 6);
    expect(ticks[0]!.labelAnchor).toBe("start");
    expect(ticks.at(-1)!.labelAnchor).toBe("end");
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(160);
    // Inward-anchored end label reserves no exterior half-label margin.
    expect(160 - (panel.x + panel.width)).toBe(4);
    const svg = renderToSVGString(spec, { width: 160, height: 64 });
    expect(svg).toContain('text-anchor="start"');
    expect(svg).toContain('text-anchor="end"');
  });

  it("renders temporal endpoints with inward anchors and matching guide plan", () => {
    const spec = gg(
      [
        { year: "1975", value: 1 },
        { year: "2025", value: 2 },
      ],
      aes({ x: "year", y: "value" }),
    )
      .geomLine()
      .scales({ x: { type: "time", temporalKind: "date", breaks: "endpoints" } })
      .spec();
    const model = runPipeline(spec, { width: 160, height: 64 });
    if (model.scales.x.type !== "time") throw new Error("expected time x scale");
    const panel = model.scene.panels[0]!;
    const ticks = panel.axisX!;
    expect(ticks).toHaveLength(2);
    expect(ticks.map((tick) => tick.value)).toEqual(model.scales.x.domain);
    expect(ticks[0]!.label).toContain("1975");
    expect(ticks[1]!.label).toContain("2025");
    expect(ticks[0]!.pos).toBeCloseTo(0, 6);
    expect(ticks.at(-1)!.pos).toBeCloseTo(panel.width, 6);
    expect(ticks[0]!.labelAnchor).toBe("start");
    expect(ticks.at(-1)!.labelAnchor).toBe("end");
    const guide = xAxisGuide(model);
    expect(guide.ticks.map((tick) => ({ value: tick.value, label: tick.label }))).toEqual(
      ticks.map((tick) => ({ value: tick.value, label: tick.label })),
    );
    expect(
      model.scaleDiagnostics.some(
        (diagnostic) => diagnostic.code === "temporal-break-outside-domain",
      ),
    ).toBe(false);
    const svg = renderToSVGString(spec, { width: 160, height: 64 });
    expect(svg).toContain('text-anchor="start"');
    expect(svg).toContain('text-anchor="end"');
  });
});

describe("includeEndpoints", () => {
  it("keeps endpoints while dropping colliding interior linear ticks", () => {
    const spec = gg(
      [
        { x: 0, y: 1 },
        { x: 50, y: 2 },
        { x: 100, y: 3 },
      ],
      aes({ x: "x", y: "y" }),
    )
      .geomPoint()
      .scales({
        x: {
          type: "linear",
          domain: [0, 100],
          expand: { mult: 0, add: 0 },
          breaks: [0.1, 50, 99.9],
          includeEndpoints: true,
        },
      })
      .spec();
    const model = runPipeline(spec, { width: 240, height: 64 });
    const ticks = model.scene.panels[0]!.axisX!;
    expect(ticks.map((tick) => tick.value)).toEqual([0, 50, 100]);
    expect(ticks[0]!.labelAnchor).toBe("start");
    expect(ticks.at(-1)!.labelAnchor).toBe("end");
    expect(ticks[1]!.labelAnchor).toBeUndefined();
    expect(xAxisGuide(model).ticks.map((tick) => tick.value)).toEqual([0, 50, 100]);
  });

  it("keeps temporal endpoints while dropping colliding interior ticks", () => {
    const spec = gg(
      [
        { date: "2020-01-01", value: 1 },
        { date: "2020-07-01", value: 2 },
        { date: "2020-12-31", value: 3 },
      ],
      aes({ x: "date", y: "value" }),
    )
      .geomLine()
      .scales({
        x: {
          type: "time",
          temporalKind: "date",
          breaks: ["2020-02-01", "2020-07-01", "2020-11-01"],
          includeEndpoints: true,
          labels: "%Y-%m-%d",
        },
      })
      .spec();
    const model = runPipeline(spec, { width: 320, height: 80 });
    const ticks = model.scene.panels[0]!.axisX!;
    expect(ticks.map((tick) => tick.value)).toEqual([
      Date.UTC(2020, 0, 1),
      Date.UTC(2020, 6, 1),
      Date.UTC(2020, 11, 31),
    ]);
    expect(ticks[0]!.labelAnchor).toBe("start");
    expect(ticks.at(-1)!.labelAnchor).toBe("end");
    expect(xAxisGuide(model).ticks.map((tick) => tick.value)).toEqual(
      ticks.map((tick) => tick.value),
    );
    expect(
      model.scaleDiagnostics.some(
        (diagnostic) => diagnostic.code === "temporal-break-outside-domain",
      ),
    ).toBe(false);
  });
});

describe("transformed endpoint collisions", () => {
  it("measures log-scale interior labels in transformed scale space", () => {
    const spec = gg(
      [
        { x: 1, y: 1 },
        { x: 1000, y: 2 },
      ],
      aes({ x: "x", y: "y" }),
    )
      .geomPoint()
      .scales({
        x: {
          type: "linear",
          transform: "log10",
          domain: [1, 1000],
          expand: { mult: 0, add: 0 },
          breaks: [10],
          includeEndpoints: true,
        },
      })
      .spec();
    const model = runPipeline(spec, { width: 160, height: 64 });
    expect(model.scene.panels[0]!.axisX!.map((tick) => tick.value)).toEqual([1, 10, 1000]);
  });
});

describe("temporal endpoint integration", () => {
  it("drops dateMinorBreaks coincident with newly added endpoint majors", () => {
    const spec = gg(
      [
        { date: "2024-01-01", value: 1 },
        { date: "2024-01-15", value: 2 },
        { date: "2024-01-31", value: 3 },
      ],
      aes({ x: "date", y: "value" }),
    )
      .geomLine()
      .scales({
        x: {
          type: "time",
          temporalKind: "date",
          breaks: ["2024-01-08", "2024-01-15"],
          includeEndpoints: true,
          dateMinorBreaks: "1 day",
          labels: "%Y-%m-%d",
        },
      })
      .spec();
    const model = runPipeline(spec, { width: 640, height: 240 });
    const ticks = xAxisGuide(model).ticks;
    for (const endpoint of [Date.UTC(2024, 0, 1), Date.UTC(2024, 0, 31)]) {
      const matching = ticks.filter((tick) => tick.value === endpoint);
      expect(matching).toHaveLength(1);
      expect(matching[0]!.kind).toBe("major");
    }
    expect(ticks.some((tick) => tick.kind === "minor" && tick.value === Date.UTC(2024, 0, 1))).toBe(
      false,
    );
    expect(
      ticks.some((tick) => tick.kind === "minor" && tick.value === Date.UTC(2024, 0, 31)),
    ).toBe(false);
  });

  it("clears stale margin overflow when endpoint labels anchor inward", () => {
    const spec = gg(
      [
        { date: "2020-01-01", value: 1 },
        { date: "2020-12-31", value: 2 },
      ],
      aes({ x: "date", y: "value" }),
    )
      .geomLine()
      .scales({
        x: {
          type: "time",
          temporalKind: "date",
          breaks: "endpoints",
          labels: "%Y-%m-%d",
        },
      })
      .spec();
    const model = runPipeline(spec, { width: 64, height: 200 });
    const guide = xAxisGuide(model);
    expect(guide.marginOverflow).toBe(false);
    expect(guide.degraded).not.toContain("temporal-label-margin-overflow");
  });

  it("recomputes overlap after endpoint filtering removes colliding ticks", () => {
    const rows = [
      { date: "2020-01-01", value: 1 },
      { date: "2020-06-01", value: 2 },
      { date: "2020-12-31", value: 3 },
    ];
    const breaks = ["2020-01-02", "2020-01-03", "2020-06-01", "2020-12-30", "2020-12-29"];
    const make = (includeEndpoints: boolean) =>
      gg(rows, aes({ x: "date", y: "value" }))
        .geomLine()
        .scales({
          x: {
            type: "time",
            temporalKind: "date",
            breaks,
            ...(includeEndpoints && { includeEndpoints: true }),
            labels: "%Y-%m-%d",
          },
        })
        .spec();
    const before = runPipeline(make(false), { width: 220, height: 120 });
    expect(xAxisGuide(before).overlap).toBe(true);
    expect(xAxisGuide(before).degraded).toContain("temporal-label-overlap");

    const after = runPipeline(make(true), { width: 220, height: 120 });
    const guide = xAxisGuide(after);
    expect(guide.overlap).toBe(false);
    expect(guide.degraded).not.toContain("temporal-label-overlap");
    expect(after.scaleDiagnostics.some((item) => item.code === "temporal-label-overlap")).toBe(
      false,
    );
  });
});

describe("degenerate endpoint dedupe", () => {
  it("collapses min === max endpoint ticks to one tick", () => {
    if (getTemporalRuntime() === null) installTemporal();
    const instant = Date.UTC(2024, 0, 1);
    const timeDomain: Domain = {
      type: "time",
      min: instant,
      max: instant,
      breaks: [instant, instant],
      temporal: { aesthetic: "x", panelIndex: 0, kind: "date", config: {} },
    };
    const timeResult = deriveTicks(timeDomain, 5, undefined, 1, horizontalCtx());
    expect(timeResult.ticks.map((tick) => tick.value)).toEqual([instant]);
    expect(timeResult.guidePlan?.ticks.map((tick) => tick.value)).toEqual([instant]);

    const linearDomain: Domain = { type: "linear", min: 5, max: 5, breaks: [5, 5] };
    const linearResult = deriveTicks(linearDomain, 5, undefined, 1, horizontalCtx());
    expect(linearResult.ticks.map((tick) => tick.value)).toEqual([5]);
  });
});
