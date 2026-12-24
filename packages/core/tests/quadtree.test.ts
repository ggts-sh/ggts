import { describe, expect, it, spyOn } from "bun:test";

import { StaticQuadtree } from "../src/dom/quadtree.ts";

describe("StaticQuadtree", () => {
  it("nearestWithin finds the closest point inside the radius, exactly", () => {
    const n = 2000;
    const xs = new Float64Array(n);
    const ys = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      xs[i] = (i % 50) * 12.5;
      ys[i] = Math.floor(i / 50) * 9.75;
    }
    const tree = new StaticQuadtree(xs, ys);
    for (let probe = 0; probe < 25; probe++) {
      const px = probe * 23.7;
      const py = probe * 14.1;
      const radius = 8;
      let best = -1;
      let bestD2 = radius * radius;
      for (let i = 0; i < n; i++) {
        const d2 = (xs[i]! - px) ** 2 + (ys[i]! - py) ** 2;
        if (d2 <= bestD2) {
          bestD2 = d2;
          best = i;
        }
      }
      expect(tree.nearestWithin(px, py, radius)).toBe(best);
    }
  });

  it("queryRect returns exactly the points in the rect", () => {
    const xs = Float64Array.from([0, 10, 20, 30, 40]);
    const ys = Float64Array.from([0, 10, 20, 30, 40]);
    const tree = new StaticQuadtree(xs, ys);
    expect(tree.queryRect(5, 5, 35, 35).toSorted((a, b) => a - b)).toEqual([1, 2, 3]);
    expect(tree.queryRect(100, 100, 200, 200)).toEqual([]);
  });

  it("handles duplicate coordinates without infinite splitting", () => {
    const xs = new Float64Array(100).fill(5);
    const ys = new Float64Array(100).fill(5);
    const tree = new StaticQuadtree(xs, ys);
    expect(tree.queryRect(0, 0, 10, 10)).toHaveLength(100);
  });

  it("finds the same points as a scan for clusters, outliers, and missing coordinates", () => {
    const n = 3000;
    const xs = Float64Array.from({ length: n }, (_, i) =>
      i % 11 === 0 ? Number.NaN : i % 3 === 0 ? 400 + (i % 7) / 100 : (i * 137) % 800,
    );
    const ys = Float64Array.from({ length: n }, (_, i) =>
      i % 13 === 0 ? Number.NaN : i % 3 === 0 ? 250 : (i * 71) % 500,
    );
    xs[1] = 1e6;
    const tree = new StaticQuadtree(xs, ys);
    for (const [x, y, radius] of [
      [400, 250, 0.03],
      [400, 250, 40],
      [10, 10, 25],
      [1e6, 71, 1],
      [400, 250, 2e6],
    ] as const) {
      const expected = Array.from(xs.keys()).filter(
        (i) => Math.abs(xs[i]! - x) <= radius && Math.abs(ys[i]! - y) <= radius,
      );
      expect(expected.length).toBeGreaterThan(0);
      const found = tree.queryRect(x - radius, y - radius, x + radius, y + radius);
      expect(found.toSorted((a, b) => a - b)).toEqual(expected);
    }
  });

  it("makes no list for each point while it builds", () => {
    const xs = Float64Array.from({ length: 2000 }, (_, i) => (i * 137) % 800);
    const ys = Float64Array.from({ length: 2000 }, (_, i) => (i * 71) % 500);
    const push = spyOn(Array.prototype, "push");
    try {
      const tree = new StaticQuadtree(xs, ys);
      const pushed = push.mock.calls.length;
      expect(tree.queryRect(0, 0, 800, 500)).toHaveLength(2000);
      expect(pushed).toBeLessThan(500);
    } finally {
      push.mockRestore();
    }
  });

  it("keeps points at infinity in one list", () => {
    const xs = new Float64Array(100).fill(Infinity);
    const moves = spyOn(Uint32Array.prototype, "set");
    try {
      const tree = new StaticQuadtree(xs, xs);
      expect(moves).not.toHaveBeenCalled();
      expect(tree.queryRect(0, 0, Infinity, Infinity)).toHaveLength(100);
    } finally {
      moves.mockRestore();
    }
  });
});
