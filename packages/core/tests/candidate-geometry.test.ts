import { describe, expect, it, spyOn } from "bun:test";

import {
  candidatePrimitiveCount,
  closestOrthInRange,
  directionalNearestInOrder,
  panelRangeInOrder,
  pathRange,
  pathSubpathIndex,
  primitiveCount,
  renderPrimitiveCount,
} from "../src/candidate-geometry.ts";
import { batchMarkCount } from "../src/pipeline.ts";
import { batchPrimitiveCount } from "../src/dom/canvas-marks-mask.ts";
import type { PathsBatch } from "../src/scene.ts";

/** Minimal paths batch with the given offsets and enough vertices. */
function pathsBatch(pathOffsets: readonly number[]): PathsBatch {
  const last = pathOffsets.at(-1) ?? 0;
  return {
    kind: "paths",
    layerIndex: 0,
    panelIndex: 0,
    positions: new Float32Array(Math.max(last, 1) * 2),
    rowIndex: new Uint32Array(Math.max(last, 1)),
    pathOffsets: Uint32Array.from(pathOffsets),
    strokes: Array.from({ length: Math.max(0, pathOffsets.length - 1) }, () => null),
    linewidth: 1,
    alpha: 1,
    curve: "linear",
  };
}

describe("pathSubpathIndex / pathRange", () => {
  const offsets = [0, 3, 5, 9] as const;
  const batch = pathsBatch(offsets);

  it("returns first, middle, and last subpath indexes and ranges", () => {
    expect(pathSubpathIndex(offsets, 0)).toBe(0);
    expect(pathSubpathIndex(offsets, 2)).toBe(0);
    expect(pathSubpathIndex(offsets, 3)).toBe(1);
    expect(pathSubpathIndex(offsets, 4)).toBe(1);
    expect(pathSubpathIndex(offsets, 5)).toBe(2);
    expect(pathSubpathIndex(offsets, 8)).toBe(2);
    expect(pathRange(batch, 0)).toEqual([0, 3]);
    expect(pathRange(batch, 2)).toEqual([0, 3]);
    expect(pathRange(batch, 3)).toEqual([3, 5]);
    expect(pathRange(batch, 4)).toEqual([3, 5]);
    expect(pathRange(batch, 5)).toEqual([5, 9]);
    expect(pathRange(batch, 8)).toEqual([5, 9]);
  });

  it("returns null for out-of-range vertices and empty offsets", () => {
    expect(pathSubpathIndex(offsets, -1)).toBeNull();
    expect(pathSubpathIndex(offsets, 9)).toBeNull();
    expect(pathSubpathIndex(offsets, 100)).toBeNull();
    expect(pathSubpathIndex([], 0)).toBeNull();
    expect(pathSubpathIndex([0], 0)).toBeNull();
    expect(pathRange(batch, -1)).toBeNull();
    expect(pathRange(batch, 9)).toBeNull();
    expect(pathRange(batch, 100)).toBeNull();
    expect(pathRange(pathsBatch([]), 0)).toBeNull();
    expect(pathRange(pathsBatch([0]), 0)).toBeNull();
  });

  it("skips zero-length spans and accepts fractional vertices like the linear scan", () => {
    const withEmpty = pathsBatch([0, 2, 2, 5]);
    expect(pathSubpathIndex(withEmpty.pathOffsets, 1)).toBe(0);
    expect(pathSubpathIndex(withEmpty.pathOffsets, 2)).toBe(2);
    expect(pathRange(withEmpty, 1)).toEqual([0, 2]);
    // vertex 2 falls in the third span [2, 5) because [2, 2) is empty.
    expect(pathRange(withEmpty, 2)).toEqual([2, 5]);
    expect(pathRange(withEmpty, 1.5)).toEqual([0, 2]);
    expect(pathRange(withEmpty, 2.25)).toEqual([2, 5]);
  });
});

describe("render vs candidate primitive algebra (tessellated path)", () => {
  it("separates render subpaths, geometry vertices, and semantic candidates", () => {
    // 2 subpaths, 9 vertices, 3 semantic anchors (tessellated path).
    const batch: PathsBatch = {
      ...pathsBatch([0, 4, 9]),
      semanticAnchors: new Uint8Array([1, 0, 0, 1, 0, 0, 0, 0, 1]),
    };
    expect(renderPrimitiveCount(batch)).toBe(2); // subpaths
    expect(primitiveCount(batch)).toBe(9); // vertices
    expect(candidatePrimitiveCount(batch)).toBe(3); // anchors
    expect(batchMarkCount(batch)).toBe(2);
    expect(batchPrimitiveCount(batch)).toBe(2);
  });
});

describe("closestOrthInRange", () => {
  // permutation is identity; orth/batch/source are per id.
  const ids = (n: number) => Uint32Array.from({ length: n }, (_, i) => i);

  it("returns the only member of a singleton range", () => {
    expect(closestOrthInRange(ids(1), [10], [0], [0], 0, 1, 99)).toBe(0);
  });

  it("picks an exact orth match and the closer of two neighbors", () => {
    const orth = [1, 3, 5, 9];
    const batch = [0, 0, 0, 0];
    const source = [0, 1, 2, 3];
    const perm = ids(4);
    expect(closestOrthInRange(perm, orth, batch, source, 0, 4, 5)).toBe(2);
    // Strictly closer to one neighbor (midpoints are equidistant and use ties).
    expect(closestOrthInRange(perm, orth, batch, source, 0, 4, 4.1)).toBe(2);
    expect(closestOrthInRange(perm, orth, batch, source, 0, 4, 2.1)).toBe(1);
    expect(closestOrthInRange(perm, orth, batch, source, 0, 4, 0)).toBe(0);
    expect(closestOrthInRange(perm, orth, batch, source, 0, 4, 100)).toBe(3);
  });

  it("breaks equidistant orth ties by higher batchId then lower source", () => {
    // target 5: id0 orth=4 (dist1) batch0; id1 orth=6 (dist1) batch2 → batch wins
    expect(closestOrthInRange(ids(2), [4, 6], [0, 2], [0, 0], 0, 2, 5)).toBe(1);
    // same batch: lower source wins
    expect(closestOrthInRange(ids(2), [4, 6], [1, 1], [3, 1], 0, 2, 5)).toBe(1);
    // equal orth run: scan the whole run for best batch/source
    expect(closestOrthInRange(ids(3), [2, 2, 2], [1, 3, 2], [0, 5, 1], 0, 3, 2)).toBe(1);
  });

  it("handles non-finite seedOrth like the linear scan", () => {
    // NaN distances never improve → keep the first member.
    expect(closestOrthInRange(ids(3), [1, 2, 3], [0, 9, 8], [0, 0, 0], 0, 3, Number.NaN)).toBe(0);
    // ±Infinity seed: every finite member has distance Infinity; batch/source ties apply.
    expect(
      closestOrthInRange(ids(3), [1, 2, 3], [0, 9, 8], [0, 0, 0], 0, 3, Number.POSITIVE_INFINITY),
    ).toBe(1); // highest batchId among equal Infinity distances
    expect(
      closestOrthInRange(ids(3), [1, 2, 3], [1, 1, 1], [5, 1, 3], 0, 3, Number.NEGATIVE_INFINITY),
    ).toBe(1); // same batch → lowest source
  });

  it("keeps the first full-tie member on the lower-side equal-orth run", () => {
    // seed 10: both orth 0 have dist 10; identical batch/source → first id wins.
    expect(closestOrthInRange(ids(3), [0, 0, 20], [1, 1, 1], [0, 0, 0], 0, 3, 10)).toBe(0);
  });

  it("picks the largest finite orth when +Infinity follows in the series", () => {
    // seed 50: finite 40 is closer than +Infinity; must not skip past 40.
    expect(
      closestOrthInRange(
        ids(3),
        [10, 40, Number.POSITIVE_INFINITY],
        [0, 0, 0],
        [0, 0, 0],
        0,
        3,
        50,
      ),
    ).toBe(1);
  });

  it("uses O(log M + T) Math.abs probes on a large sorted series", () => {
    // Structural complexity guard: linear scan would call Math.abs ~2*(M-1) times
    // per series (distance + priorDistance). Binary search + tie expand is O(log M).
    const M = 4096;
    const orth = Float32Array.from({ length: M }, (_, i) => i);
    const batch = new Uint32Array(M);
    const source = Uint32Array.from({ length: M }, (_, i) => i);
    const perm = ids(M);
    const absSpy = spyOn(Math, "abs");
    try {
      // Seed orth at the middle of the range (id 2048).
      expect(closestOrthInRange(perm, orth, batch, source, 0, M, 2048)).toBe(2048);
      // log2(4096)=12; allow generous headroom for bound probes + expand.
      expect(absSpy.mock.calls.length).toBeLessThan(64);
      expect(absSpy.mock.calls.length).toBeGreaterThan(0);
    } finally {
      absSpy.mockRestore();
    }
  });
});

describe("directionalNearestInOrder / panelRangeInOrder", () => {
  it("finds nearest in-direction with topmost paint order on full orth ties", () => {
    // order by primary (x): ids at x=0,10,10,20
    const order = [0, 1, 2, 3];
    const primary = [0, 10, 10, 20];
    const orth = [0, 5, 3, 0]; // at x=10, id2 has smaller orth to seed y=0 than id1
    // right from id0 (0,0): nearest primary is x=10; min orth is id2 (3)
    expect(directionalNearestInOrder(order, primary, orth, 0, 4, 0, 0, 0, true)).toBe(2);
    // left from id3: nearest is x=10 run; min orth id2
    expect(directionalNearestInOrder(order, primary, orth, 0, 4, 3, 20, 0, false)).toBe(2);
    // full orth tie at x=10: both orth 5 → later-painted higher id
    expect(directionalNearestInOrder(order, primary, [0, 5, 5, 0], 0, 4, 0, 0, 0, true)).toBe(2);
  });

  it("returns seed when nothing lies in-direction or seed primary is non-finite", () => {
    const order = [0, 1];
    const primary = [0, 10];
    const orth = [0, 0];
    expect(directionalNearestInOrder(order, primary, orth, 0, 2, 1, 10, 0, true)).toBe(1);
    expect(directionalNearestInOrder(order, primary, orth, 0, 2, 0, Number.NaN, 0, true)).toBe(0);
  });

  it("probes O(log n + k) order indices on a large single-panel line", () => {
    const n = 4096;
    const order = Uint32Array.from({ length: n }, (_, i) => i);
    const primary = Float32Array.from({ length: n }, (_, i) => i);
    const orth = new Float32Array(n);
    let probes = 0;
    const next = directionalNearestInOrder(order, primary, orth, 0, n, 100, 100, 0, true, () => {
      probes += 1;
    });
    expect(next).toBe(101);
    // log2(4096)=12; equal-primary run k=1; allow headroom for panel/primary bounds.
    expect(probes).toBeLessThan(80);
  });

  it("does not linear-skip a dense seed-primary stack (upper_bound)", () => {
    const stack = 2000;
    const n = stack + 1;
    const order = Uint32Array.from({ length: n }, (_, i) => i);
    const primary = Float32Array.from({ length: n }, (_, i) => (i < stack ? 0 : 1));
    const orth = new Float32Array(n);
    let probes = 0;
    const next = directionalNearestInOrder(order, primary, orth, 0, n, 500, 0, 0, true, () => {
      probes += 1;
    });
    expect(next).toBe(stack);
    expect(probes).toBeLessThan(80);
    expect(probes).toBeLessThan(stack / 2);
  });

  it("panelRangeInOrder isolates a panel segment", () => {
    // order: panel0, panel0, panel1, panel1, panel2
    const order = [0, 1, 2, 3, 4];
    const panels = [0, 0, 1, 1, 2];
    expect(panelRangeInOrder(order, panels, 0)).toEqual([0, 2]);
    expect(panelRangeInOrder(order, panels, 1)).toEqual([2, 4]);
    expect(panelRangeInOrder(order, panels, 2)).toEqual([4, 5]);
    expect(panelRangeInOrder(order, panels, 9)).toEqual([5, 5]);
  });
});

import {
  closestPathEdge,
  pathSegmentsIntersectRect,
  pathSubpathAabb,
  pathVertexStrokeAabb,
} from "../src/candidate-path-geometry.ts";

describe("path AABB / edge helpers (candidate-path-geometry)", () => {
  it("pathSubpathAabb pads subpath bounds by linewidth/2 + hitTolerance", () => {
    const batch = pathsBatch([0, 2]);
    batch.positions = Float32Array.from([0, 0, 10, 10]);
    batch.linewidth = 2;
    expect(pathSubpathAabb(batch, 100, 200, 0, 2, 0, 0, 3)).toEqual([
      100 - 4,
      200 - 4,
      100 + 10 + 4,
      200 + 10 + 4,
    ]);
  });

  it("pathVertexStrokeAabb uses incident neighbors for stroke pads", () => {
    const batch = pathsBatch([0, 3]);
    batch.positions = Float32Array.from([0, 0, 10, 0, 10, 10]);
    batch.linewidth = 0;
    expect(pathVertexStrokeAabb(batch, 0, 0, 1, 0, 3, 1)).toEqual([-1, -1, 11, 11]);
  });

  it("closestPathEdge returns the first edge within slop", () => {
    const batch = pathsBatch([0, 3]);
    batch.positions = Float32Array.from([0, 0, 10, 0, 20, 0]);
    expect(closestPathEdge(batch, [0, 2], 5, 0, 0.5)).toBe(0);
    expect(closestPathEdge(batch, [0, 2], 15, 0, 0.5)).toBe(1);
    expect(closestPathEdge(batch, null, 5, 0, 1)).toBe(Infinity);
  });

  it("closestPathEdge measures the drawn stair, not the chord (step-hv)", () => {
    const batch = pathsBatch([0, 2]);
    batch.positions = Float32Array.from([0, 0, 100, 100]);
    batch.curve = "step-hv";
    // Drawn: (0,0) → (100,0) → (100,100). A pointer on the horizontal leg hits.
    expect(closestPathEdge(batch, [0, 1], 90, 0, 2)).toBe(0);
    // A pointer on the vertical leg hits.
    expect(closestPathEdge(batch, [0, 1], 100, 90, 2)).toBe(0);
    // The chord midpoint is 50px from every drawn leg, so it misses.
    expect(closestPathEdge(batch, [0, 1], 50, 50, 2)).toBe(Infinity);
  });

  it("closestPathEdge measures the drawn stair for step-vh and step-mid", () => {
    const vh = pathsBatch([0, 2]);
    vh.positions = Float32Array.from([0, 0, 100, 100]);
    vh.curve = "step-vh";
    // Drawn: (0,0) → (0,100) → (100,100).
    expect(closestPathEdge(vh, [0, 1], 0, 90, 2)).toBe(0);
    expect(closestPathEdge(vh, [0, 1], 90, 0, 2)).toBe(Infinity);

    const mid = pathsBatch([0, 2]);
    mid.positions = Float32Array.from([0, 0, 100, 100]);
    mid.curve = "step";
    // Drawn: (0,0) → (50,0) → (50,100) → (100,100).
    expect(closestPathEdge(mid, [0, 1], 50, 50, 2)).toBe(0);
    expect(closestPathEdge(mid, [0, 1], 90, 0, 2)).toBe(Infinity);
  });

  it("pathSegmentsIntersectRect detects an edge crossing the query box", () => {
    const batch = pathsBatch([0, 2]);
    batch.positions = Float32Array.from([0, 0, 10, 10]);
    expect(pathSegmentsIntersectRect(batch, 0, 0, [0, 1], 4, 4, 6, 6)).toBe(true);
    expect(pathSegmentsIntersectRect(batch, 0, 0, [0, 1], 20, 20, 30, 30)).toBe(false);
  });

  it("pathSegmentsIntersectRect does not draw an edge that lies on one side of the box", () => {
    let drawn = 0;
    const batch = {
      ...pathsBatch([0, 2]),
      positions: Float32Array.from([0, 0, 10, 10]),
      get curve(): "step" {
        drawn++;
        return "step";
      },
    };
    for (const box of [
      [11, 0, 20, 10],
      [-9, 0, -1, 10],
      [0, 11, 10, 20],
      [0, -9, 10, -1],
    ] as const)
      expect(pathSegmentsIntersectRect(batch, 0, 0, [0, 1], ...box)).toBe(false);
    expect(drawn).toBe(0);
    expect(pathSegmentsIntersectRect(batch, 0, 0, [0, 1], 10, 10, 20, 20)).toBe(true);
    expect(drawn).toBe(1);
  });

  it("pathSegmentsIntersectRect crosses the drawn stair, not the chord", () => {
    const batch = pathsBatch([0, 2]);
    batch.positions = Float32Array.from([0, 0, 100, 100]);
    batch.curve = "step-hv";
    // Drawn: (0,0) → (100,0) → (100,100). A box on the horizontal leg crosses.
    expect(pathSegmentsIntersectRect(batch, 0, 0, [0, 1], 80, -5, 95, 5)).toBe(true);
    // A box on the chord midpoint does not — no drawn leg goes there.
    expect(pathSegmentsIntersectRect(batch, 0, 0, [0, 1], 45, 45, 55, 55)).toBe(false);
  });
});
