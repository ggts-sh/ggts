/**
 * Geometry characterization — layout-scale-helpers.
 */
import { fromAny } from "@total-typescript/shoehorn";
import { describe, expect, it } from "bun:test";

describe("buildRenderModelScaleState", () => {
  it("includes only non-null color/fill state entries", async () => {
    const { buildRenderModelScaleState } =
      await import("../../src/pipeline/assemble-render-model-scales.ts");
    const colorState = fromAny({ domain: ["a"], assigned: { a: 0 } });
    expect(buildRenderModelScaleState(colorState, null)).toEqual({ color: colorState });
    expect(buildRenderModelScaleState(null, null)).toEqual({});
  });
});

describe("placeSceneLegends", () => {
  it("offsets legend x by scene width minus block width and edge pad", async () => {
    const { placeSceneLegends } = await import("../../src/pipeline/assemble-scene-legends.ts");
    const { LEGEND_EDGE_PAD } = await import("../../src/pipeline/layout-helpers.ts");
    const legends = placeSceneLegends({
      legends: [fromAny({ x: 0, y: 5, width: 10, height: 10, title: "", items: [] })],
      legendWidth: 40,
      sceneWidth: 200,
      panelY: 12,
    });
    expect(legends[0]!.x).toBe(200 - 40 - LEGEND_EDGE_PAD);
    expect(legends[0]!.y).toBe(5 + 12);
  });
});

describe("geometryPanelFrame", () => {
  it("swaps extents under coord flip", async () => {
    const { geometryPanelFrame } =
      await import("../../src/pipeline/assemble-geometry-panel-frame.ts");
    const placement = {
      x: 0,
      y: 0,
      width: 80,
      height: 40,
      ticksH: [],
      ticksV: [],
      showAxisX: true,
      showAxisY: true,
    };
    const xScale = {
      type: "linear" as const,
      domain: [0, 1] as [number, number],
      range: [0, 1] as [number, number],
      normalize: (v: number) => v,
    };
    const yScale = {
      type: "linear" as const,
      domain: [0, 1] as [number, number],
      range: [0, 1] as [number, number],
      normalize: (v: number) => v,
    };
    const flipped = geometryPanelFrame(placement, { x: xScale, y: yScale }, true);
    expect(flipped.innerWidth).toBe(40);
    expect(flipped.innerHeight).toBe(80);
    expect(flipped.xScale).toBe(xScale);
  });
});
