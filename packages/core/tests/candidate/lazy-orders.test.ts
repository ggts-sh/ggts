import { describe, expect, it, spyOn } from "bun:test";

import { buildCandidateStore } from "../../src/candidate-store.ts";
import { sceneWithPoints } from "./fixtures.ts";

const N = 200;

describe("sorted orders of the candidate store", () => {
  it("are built at the first keyboard move, not at the first hover", () => {
    const store = buildCandidateStore(
      sceneWithPoints(Array.from({ length: N }, (_, i) => [(i * 31) % 101, (i * 79) % 103])),
    );
    const spies = [
      spyOn(Array.prototype, "toSorted"),
      spyOn(Uint32Array.prototype, "sort"),
      spyOn(Uint32Array.prototype, "toSorted"),
    ];
    /** Sorts of a list that holds every mark. */
    const fullSorts = () =>
      spies
        .flatMap((spy) => spy.mock.contexts as unknown as ArrayLike<unknown>[])
        .filter((list) => list.length === N).length;
    try {
      expect(store.candidate(0)?.id).toBe(0);
      expect(store.nearest(50, 50, { mode: "xy", maxDistance: 10 })).not.toBeNull();
      store.hitTest(50, 50);
      expect(fullSorts()).toBe(0);

      const first = store.traverse(null);
      expect(first).not.toBeNull();
      const built = fullSorts();
      expect(built).toBeGreaterThan(0);
      store.traverse(first);
      store.cycle(first!);
      expect(fullSorts()).toBe(built);
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });

  it("give a brush over all marks its order without a sort for each move", () => {
    const store = buildCandidateStore(
      sceneWithPoints(Array.from({ length: N }, (_, i) => [(i * 31) % 101, (i * 79) % 103])),
    );
    const first = store.queryRect(-10, -10, 200, 200);
    const sorts = [spyOn(Array.prototype, "sort"), spyOn(Uint32Array.prototype, "sort")];
    let later: Uint32Array;
    try {
      later = store.queryRect(-20, -20, 200, 200);
      for (const sort of sorts) expect(sort).not.toHaveBeenCalled();
    } finally {
      for (const sort of sorts) sort.mockRestore();
    }
    const byPosition = Array.from(first.keys()).toSorted(
      (a, b) => store.y[a]! - store.y[b]! || store.x[a]! - store.x[b]! || a - b,
    );
    expect([...first]).toEqual(byPosition);
    expect([...later]).toEqual(byPosition);
    // A small brush takes the other path: it sorts only the ranks of its own marks.
    const few = byPosition.filter((id) => store.x[id]! <= 20 && store.y[id]! <= 20);
    expect(few.length).toBeGreaterThan(1);
    expect(few.length * 16).toBeLessThan(N);
    expect([...store.queryRect(0, 0, 20, 20)]).toEqual(few);
  });
});

describe("spatial index of the candidate store", () => {
  it("is built at the first pointer query, not when a mark is read", () => {
    const store = buildCandidateStore(
      sceneWithPoints(Array.from({ length: N }, (_, i) => [(i * 31) % 101, (i * 79) % 103])),
    );
    // The index copies the anchors of every mark to doubles.
    const copies = spyOn(Float64Array, "from");
    try {
      expect(store.candidate(0)?.id).toBe(0);
      expect(store.x).toHaveLength(N);
      expect(store.traverse(null)).not.toBeNull();
      expect(copies).not.toHaveBeenCalled();

      expect(store.nearest(50, 50, { mode: "xy", maxDistance: 10 })).not.toBeNull();
      const built = copies.mock.calls.length;
      expect(built).toBeGreaterThan(0);
      store.nearest(20, 20, { mode: "xy", maxDistance: 10 });
      store.hitTest(50, 50);
      store.queryRect(0, 0, 60, 60);
      expect(copies.mock.calls.length).toBe(built);
    } finally {
      copies.mockRestore();
    }
  });
});
