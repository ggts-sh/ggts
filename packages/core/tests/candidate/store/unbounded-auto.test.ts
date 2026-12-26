/**
 * Omitted inspect auto sets `unboundedAutoX: true` to lift only the x-axis
 * distance limit; direct +Infinity lifts both axes, and -Infinity is no longer
 * a sentinel.
 */
import { describe, expect, it } from "bun:test";

import { buildCandidateStore } from "../../../src/candidate-store.ts";
import type { PathsBatch, Scene } from "../../../src/scene.ts";
import { scene } from "../fixtures.ts";
import { oracleNearestX, stackedAreaScene } from "./filled-area-fixtures.ts";

function areaStore(plot: Scene) {
  return buildCandidateStore(plot, {
    datum: ({ primitiveIndex, batchIndex }) => {
      const batch = plot.batches[batchIndex]!;
      if (batch.kind !== "paths") return { autoMode: "x" as const };
      const x = batch.positions[primitiveIndex * 2]!;
      const y = batch.positions[primitiveIndex * 2 + 1]!;
      return { xValue: x, yValue: y, autoMode: "x" as const, seriesId: 0 };
    },
  });
}

describe("CandidateStore.nearest auto — unboundedAutoX option", () => {
  it("prefers an exact point hit over path x-snap when the pointer is on the point", () => {
    const plot = scene();
    plot.batches = [
      {
        kind: "points",
        layerIndex: 0,
        panelIndex: 0,
        positions: new Float32Array([50, 30]),
        rowIndex: new Uint32Array([0]),
        size: 5,
        alpha: 1,
        shape: "circle",
        fill: null,
      },
      {
        kind: "paths",
        layerIndex: 1,
        panelIndex: 0,
        positions: new Float32Array([0, 80, 50, 80, 100, 80]),
        rowIndex: new Uint32Array([1, 2, 3]),
        pathOffsets: new Uint32Array([0, 3]),
        strokes: [null],
        linewidth: 2,
        alpha: 1,
        curve: "linear",
      },
    ];
    const store = buildCandidateStore(plot, {
      datum: ({ kind, primitiveIndex }) =>
        kind === "points"
          ? { xValue: 50, yValue: 30, autoMode: "exact" as const, seriesId: 0 }
          : {
              xValue: primitiveIndex * 50,
              yValue: 80,
              autoMode: "x" as const,
              seriesId: 1,
            },
    });
    // Probe slightly off the point center but still inside the ring (size 5 + tol 3).
    // Path vertex at x=50 has axis distance 2; point exact distance is ~2.8.
    // Pure distance ranking therefore prefers the path (the #770 bug).
    const hit = store.nearest(52, 32, { mode: "auto", maxDistance: 24, unboundedAutoX: true });
    expect(hit).not.toBeNull();
    expect(hit!.id).toBe(0);
    expect(hit!.mode).toBe("exact");
    expect(hit!.rowIndex).toBe(0);
  });

  it("lifts only the x-axis limit for unboundedAutoX and ignores -Infinity sentinel", () => {
    const plot = scene();
    plot.batches = [
      {
        kind: "segments",
        layerIndex: 0,
        panelIndex: 0,
        segments: new Float32Array([20, 0, 20, 100, 0, 40, 100, 40]),
        rowIndex: new Uint32Array([0, 1]),
        stroke: null,
        linewidth: 1,
        alpha: 1,
      },
    ];
    const store = buildCandidateStore(plot, {
      datum: ({ primitiveIndex }) => ({
        xValue: primitiveIndex === 0 ? 20 : null,
        yValue: primitiveIndex === 1 ? 40 : null,
      }),
    });
    // unboundedAutoX lifts only x's limit. Direct positive infinity retains
    // its existing meaning and lifts both axis limits. -Infinity is no longer
    // treated as a sentinel.
    expect(
      store.nearest(90, 70, { mode: "auto", maxDistance: 24, unboundedAutoX: true }),
    ).toMatchObject({
      id: 0,
      mode: "x",
    });
    expect(store.nearest(90, 70, { mode: "auto", maxDistance: Infinity })).toMatchObject({
      id: 1,
      mode: "y",
    });
    expect(store.nearest(90, 70, { mode: "auto", maxDistance: -Infinity })).toBeNull();
  });

  it("nearest auto on a filled-only area x-snaps to the oracle vertex", () => {
    const plot = stackedAreaScene(2, 30);
    const store = areaStore(plot);
    for (let i = 0; i < 8; i++) {
      const px = 20 + i * 20;
      const py = 55;
      const got =
        store.nearest(px, py, { mode: "auto", maxDistance: 24, unboundedAutoX: true })?.id ?? null;
      const want = oracleNearestX(plot, px, py, Infinity);
      expect(got).toBe(want);
    }
  });

  it("applies the default x distance per vertex in a mixed-auto filled span", () => {
    const plot = stackedAreaScene(1, 40, 2000);
    const batch = plot.batches[0] as PathsBatch;
    const x = (batch.positions[2]! + batch.positions[4]!) / 2;
    for (const [representativeMode, id] of [
      ["y", 2],
      ["x", 0],
    ] as const) {
      const store = buildCandidateStore(plot, {
        datum: ({ primitiveIndex }) => ({
          xValue: batch.positions[primitiveIndex * 2]!,
          yValue: batch.positions[primitiveIndex * 2 + 1]!,
          autoMode:
            primitiveIndex === 0 ? representativeMode : representativeMode === "x" ? "y" : "x",
        }),
      });
      expect(
        store.nearest(x, 60, { mode: "auto", maxDistance: 24, unboundedAutoX: true }),
      ).toMatchObject({
        id,
        mode: "x",
      });
    }
  });
});
