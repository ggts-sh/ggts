/**
 * #1342 — filled-area shortlist must be O(subpaths), not O(vertices).
 * Id-exact parity with the topmost / nearest-anchor / axis-snap contracts.
 */
import { describe, expect, it, spyOn } from "bun:test";

import { createHitGeometry } from "../../../src/candidate-hit-geometry.ts";
import { buildCandidateStore } from "../../../src/candidate-store.ts";
import { ExtendedAabbIndex } from "../../../src/candidate-store-extended-aabb.ts";
import { FilledSpanIndex } from "../../../src/candidate-store-filled-spans.ts";
import { buildCandidateTable } from "../../../src/candidate-store-indexes.ts";
import type { PathsBatch, Scene } from "../../../src/scene.ts";
import { scene } from "../fixtures.ts";
import { oracleHitId, oracleNearestX, stackedAreaScene } from "./filled-area-fixtures.ts";

function areaStore(plot: Scene, flip = false) {
  return buildCandidateStore(plot, {
    flip,
    datum: ({ primitiveIndex, batchIndex }) => {
      const batch = plot.batches[batchIndex]!;
      if (batch.kind !== "paths") return { autoMode: "x" as const };
      const x = batch.positions[primitiveIndex * 2]!;
      const y = batch.positions[primitiveIndex * 2 + 1]!;
      return { xValue: x, yValue: y, autoMode: "x" as const, seriesId: 0 };
    },
  });
}

describe("filled-area hit shortlist (#1342)", () => {
  it("hitTest matches the topmost+nearest-anchor oracle on a multi-group grid", () => {
    const plot = stackedAreaScene(3, 40);
    const store = areaStore(plot);
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 8; j++) {
        const px = 10 + i * 18;
        const py = 20 + j * 10;
        const got = store.hitTest(px, py)?.id ?? null;
        const want = oracleHitId(plot, px, py);
        expect(got).toBe(want);
      }
    }
  });

  it("nearest mode x matches the full-scan axis oracle", () => {
    const plot = stackedAreaScene(3, 40);
    const store = areaStore(plot);
    const maxDistance = 24;
    for (let i = 0; i < 12; i++) {
      const px = 8 + i * 15;
      const py = 40 + (i % 5) * 8;
      const got = store.nearest(px, py, { mode: "x", maxDistance })?.id ?? null;
      const want = oracleNearestX(plot, px, py, maxDistance);
      expect(got).toBe(want);
    }
  });

  it("nearest auto on a filled-only area x-snaps to the oracle vertex", () => {
    const plot = stackedAreaScene(2, 30);
    const store = areaStore(plot);
    const maxDistance = 24;
    for (let i = 0; i < 8; i++) {
      const px = 20 + i * 20;
      const py = 55;
      const got = store.nearest(px, py, { mode: "auto", maxDistance })?.id ?? null;
      const want = oracleNearestX(plot, px, py, maxDistance);
      expect(got).toBe(want);
    }
  });

  it("ranks vertices on both sides of a tied axis position, including after a flip", () => {
    for (const flip of [false, true]) {
      const plot = stackedAreaScene(1, 40);
      const batch = plot.batches[0] as PathsBatch;
      for (let i = 0; i < batch.rowIndex.length; i++) {
        batch.positions[i * 2 + (flip ? 1 : 0)] = batch.rowIndex[i]! * 2;
        batch.positions[i * 2 + (flip ? 0 : 1)] = i < 40 ? 20 : 80;
      }
      const store = areaStore(plot, flip);
      for (const mode of ["x", "auto"] as const) {
        const center = store.nearest(flip ? 50 : 41, flip ? 41 : 50, { mode, maxDistance: 1 });
        expect(center).toMatchObject({ id: 59, distance: 1, mode: "x" });
        const top = store.nearest(flip ? 10 : 41, flip ? 41 : 10, { mode, maxDistance: 1 });
        expect(top).toMatchObject({ id: 21, distance: 1, mode: "x" });
      }
    }
  });

  it("finds a farther valid anchor when both closest vertices lack x tokens", () => {
    const plot = stackedAreaScene(1, 40);
    const batch = plot.batches[0] as PathsBatch;
    for (let i = 0; i < batch.rowIndex.length; i++) {
      batch.positions[i * 2] = batch.rowIndex[i]! * 2;
      batch.positions[i * 2 + 1] = i < 40 ? 20 : 80;
    }
    const store = buildCandidateStore(plot, {
      datum: ({ primitiveIndex }) => {
        const row = batch.rowIndex[primitiveIndex]!;
        return { xValue: row === 20 ? null : row, autoMode: "x" };
      },
    });
    for (const mode of ["x", "auto"] as const) {
      expect(store.nearest(40, 20, { mode, maxDistance: 3 })).toMatchObject({
        id: 21,
        distance: 2,
        mode: "x",
      });
    }
  });

  it("nearest auto x-snaps a filled band when the probe is far on y", () => {
    // Thin band near the bottom; probe shares x with a vertex but sits far above
    // the subpath AABB. Pre-#1342 the x-strip shortlisted anchors; after NaN
    // omission auto must still pull filled reps via strip extended AABBs.
    const plot = scene();
    plot.batches = [
      {
        kind: "paths",
        layerIndex: 0,
        panelIndex: 0,
        positions: new Float32Array([
          20,
          90,
          60,
          88,
          100,
          90,
          140,
          87,
          180,
          91, // upper
          180,
          100,
          140,
          102,
          100,
          100,
          60,
          101,
          20,
          100, // lower reversed
        ]),
        rowIndex: new Uint32Array([0, 1, 2, 3, 4, 4, 3, 2, 1, 0]),
        pathOffsets: new Uint32Array([0, 10]),
        fills: [null],
        strokes: [null],
        closed: true,
        linewidth: 0,
        alpha: 1,
        curve: "linear",
      },
    ];
    const store = areaStore(plot);
    const maxDistance = 24;
    const px = 100;
    const py = 20; // far above the band (y≈87–102)
    const explicit = store.nearest(px, py, { mode: "x", maxDistance })?.id ?? null;
    const auto = store.nearest(px, py, { mode: "auto", maxDistance })?.id ?? null;
    const want = oracleNearestX(plot, px, py, maxDistance);
    expect(want).not.toBeNull();
    expect(explicit).toBe(want);
    expect(auto).toBe(want);
  });

  it("extended index holds one entry per filled subpath and builds snapping classes lazily", () => {
    const groups = 4;
    const rows = 80;
    const plot = stackedAreaScene(groups, rows);
    const store = areaStore(plot);
    const log2 = spyOn(Math, "log2");
    try {
      expect(store.size).toBe(groups * rows * 2);
      // hitTest builds extendedClasses (one entry per subpath), not snappingFilledClasses.
      store.hitTest(100, 60);
      expect(log2).toHaveBeenCalledTimes(groups);
      log2.mockClear();
      // First auto nearest builds snappingFilledClasses lazily (one entry per subpath).
      expect(store.nearest(100, 60, { mode: "auto", maxDistance: 24 })).not.toBeNull();
      expect(log2).toHaveBeenCalledTimes(groups);
    } finally {
      log2.mockRestore();
    }
    const table = buildCandidateTable(plot, {
      hitTolerance: 3,
      datum: () => ({ autoMode: "x" as const }),
    });
    const hit = createHitGeometry(table);
    const extended = new ExtendedAabbIndex(table, hit, new FilledSpanIndex(table));
    const shortlist: number[] = [];
    extended.addIntersecting(100, 60, 100, 60, shortlist);
    expect(shortlist.length).toBe(groups);
  });

  it("queryRect still returns every vertex of a hit filled subpath", () => {
    const rows = 25;
    const plot = stackedAreaScene(1, rows);
    const store = areaStore(plot);
    // Interior brush whose center is inside the band, anchors may lie outside.
    const hits = Array.from(store.queryRect(90, 40, 110, 50)).toSorted((a, b) => a - b);
    expect(hits).toEqual(Array.from({ length: rows * 2 }, (_, i) => i));
  });

  it("queryRect selects only local vertices when the brush center is outside the fill", () => {
    // Triangle (20,20) (80,20) (50,80). Brush over the top edge near (50,20)
    // with center outside the fill — only nearby top-edge vertices, not the
    // whole subpath (and not empty via rep-only edge checks).
    const plot = scene();
    plot.batches = [
      {
        kind: "paths",
        layerIndex: 0,
        panelIndex: 0,
        positions: new Float32Array([20, 20, 50, 20, 80, 20, 50, 80]),
        rowIndex: new Uint32Array([0, 1, 2, 3]),
        pathOffsets: new Uint32Array([0, 4]),
        fills: [null],
        strokes: [null],
        closed: true,
        linewidth: 0,
        alpha: 1,
        curve: "linear",
      },
    ];
    const store = areaStore(plot);
    // Brush (45,15)-(55,22): covers the mid top vertex (50,20); center (50,18.5)
    // is outside the fill (above the top edge). Must not return the bottom tip.
    const hits = new Set(Array.from(store.queryRect(45, 15, 55, 22)));
    expect(hits.has(1)).toBe(true); // mid top vertex
    expect(hits.has(3)).toBe(false); // bottom tip (50,80)
  });

  it("hitTest and nearest(auto) read batches per subpath, not per vertex, on a dense stacked area", () => {
    // 8 × 2000 closed-band verts = 32k candidates. A scan of every vertex
    // reads a batch once per vertex (batchAt in candidate-hit-geometry). Counting reads does not depend on CI speed.
    const plot = stackedAreaScene(8, 2000);
    let batchIndexReads = 0;
    plot.batches = new Proxy(plot.batches, {
      get(target, property, receiver): unknown {
        if (typeof property === "string" && /^\d+$/.test(property)) batchIndexReads++;
        return Reflect.get(target, property, receiver) as unknown;
      },
    });
    const store = areaStore(plot);
    expect(store.size).toBe(32_000);
    const probes: [number, number][] = [];
    for (let i = 0; i < 20; i++) probes.push([15 + i * 9, 50]);
    // Warm up once so build cost is not in the sample.
    for (const [x, y] of probes) {
      store.hitTest(x, y);
      store.nearest(x, y, { mode: "auto", maxDistance: 24 });
    }
    batchIndexReads = 0;
    for (const [x, y] of probes) store.hitTest(x, y);
    const hitReads = batchIndexReads;
    batchIndexReads = 0;
    for (const [x, y] of probes) store.nearest(x, y, { mode: "auto", maxDistance: 24 });
    const nearestReads = batchIndexReads;
    // The shortlist holds at most one entry per subpath (8), so reads stay
    // far below the 32k vertices that one probe would read in a full scan.
    // Reads must be counted at all, or the bounds below pass without a check.
    expect(hitReads).toBeGreaterThan(0);
    expect(nearestReads).toBeGreaterThan(0);
    expect(hitReads / probes.length).toBeLessThan(200);
    expect(nearestReads / probes.length).toBeLessThan(200);
  });

  it("nearest prefers the higher id on an exact (distance, orth) tie inside a filled span", () => {
    // Zero-height band: upper and lower vertices share (x,y). Descending
    // shortlist contract → highest id wins the tie (topmost).
    const plot = scene();
    plot.batches = [
      {
        kind: "paths",
        layerIndex: 0,
        panelIndex: 0,
        positions: new Float32Array([
          0,
          50,
          50,
          50,
          100,
          50, // upper
          100,
          50,
          50,
          50,
          0,
          50, // lower (coincident)
        ]),
        rowIndex: new Uint32Array([0, 1, 2, 2, 1, 0]),
        pathOffsets: new Uint32Array([0, 6]),
        fills: [null],
        strokes: [null],
        closed: true,
        linewidth: 0,
        alpha: 1,
        curve: "linear",
      },
    ];
    const store = areaStore(plot);
    const hit = store.nearest(50, 50, { mode: "x", maxDistance: 24 });
    expect(hit).not.toBeNull();
    // Coincident at x=50: ids 1 (upper mid) and 4 (lower mid). Prefer 4.
    expect(hit!.id).toBe(4);
  });

  it("nearest mode x skips filled vertices without an x token, not the whole subpath", () => {
    const plot = scene();
    plot.batches = [
      {
        kind: "paths",
        layerIndex: 0,
        panelIndex: 0,
        positions: new Float32Array([20, 40, 60, 40, 100, 40, 100, 80, 60, 80, 20, 80]),
        rowIndex: new Uint32Array([0, 1, 2, 2, 1, 0]),
        pathOffsets: new Uint32Array([0, 6]),
        fills: [null],
        strokes: [null],
        closed: true,
        linewidth: 0,
        alpha: 1,
        curve: "linear",
      },
    ];
    // Rep (id 0) has no x token; later vertices do — whole subpath must still snap.
    const store = buildCandidateStore(plot, {
      datum: ({ primitiveIndex }) =>
        primitiveIndex === 0
          ? { xValue: null, yValue: 40, autoMode: "x" as const }
          : {
              xValue: [20, 60, 100, 100, 60, 20][primitiveIndex],
              yValue: [40, 40, 40, 80, 80, 80][primitiveIndex],
              autoMode: "x" as const,
            },
    });
    const hit = store.nearest(60, 30, { mode: "x", maxDistance: 24 });
    expect(hit).not.toBeNull();
    expect(hit!.id).not.toBe(0);
    expect(hit!.id).toBe(1);
  });

  it("picks the nearest upper-edge anchor inside a single filled band", () => {
    // Triangle-like band so anchors are not uniform — nearest vertex is non-obvious.
    const plot = scene();
    plot.batches = [
      {
        kind: "paths",
        layerIndex: 0,
        panelIndex: 0,
        positions: new Float32Array([
          20,
          30,
          60,
          20,
          100,
          30,
          140,
          25,
          180,
          35, // upper
          180,
          90,
          140,
          95,
          100,
          90,
          60,
          95,
          20,
          90, // lower reversed
        ]),
        rowIndex: new Uint32Array([0, 1, 2, 3, 4, 4, 3, 2, 1, 0]),
        pathOffsets: new Uint32Array([0, 10]),
        fills: [null],
        strokes: [null],
        closed: true,
        linewidth: 0,
        alpha: 1,
        curve: "linear",
      },
    ];
    const store = areaStore(plot);
    // Probe near upper vertex at (100, 30).
    const hit = store.hitTest(102, 40);
    expect(hit).not.toBeNull();
    expect(hit!.id).toBe(oracleHitId(plot, 102, 40));
    // Nearest on x near the right side should prefer the rightmost upper vertex.
    const near = store.nearest(175, 50, { mode: "x", maxDistance: 24 });
    expect(near?.id).toBe(oracleNearestX(plot, 175, 50, 24));
  });
});
