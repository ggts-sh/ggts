/**
 * `nearest` runs on each pointer move. Its shortlist holds only candidates that
 * can win, and its result stays equal to a scan of every candidate.
 */
import { describe, expect, it, spyOn } from "bun:test";

import { createHitGeometry } from "../../../src/candidate-hit-geometry.ts";
import { buildCandidateStore } from "../../../src/candidate-store.ts";
import { buildCandidateStoreIndexes } from "../../../src/candidate-store-indexes.ts";
import { findNearest } from "../../../src/candidate-store-nearest.ts";
import { buildSpatialIndex } from "../../../src/candidate-store-spatial-index.ts";
import type {
  CandidateInspectMode,
  CandidateStoreOptions,
} from "../../../src/candidate-store-types.ts";
import type { Scene } from "../../../src/scene.ts";
import {
  edges,
  filledBand,
  line,
  plot,
  points,
  rects,
  seeded,
  segments,
  shapes,
  wavyBand,
} from "../nearest-scenes.ts";

const COUNT = 5000;
const MODES: readonly CandidateInspectMode[] = ["auto", "exact", "x", "y", "xy"];

// Every third candidate has no x value and every fifth has no y value, so the
// axis modes also reject candidates that a strip finds.
const options: CandidateStoreOptions = {
  hitTolerance: 3,
  datum: ({ primitiveIndex }) => ({
    xValue: primitiveIndex % 3 === 0 ? null : primitiveIndex,
    yValue: primitiveIndex % 5 === 0 ? null : primitiveIndex,
  }),
};

const complete: CandidateStoreOptions = { datum: () => ({ xValue: 1, yValue: 1 }) };
const exactHits: CandidateStoreOptions = {
  datum: () => ({ xValue: 1, yValue: 1, autoMode: "exact" }),
};

/** Many marks share one position on an axis, for example the points of a category. */
function inColumns(batch: ReturnType<typeof points>, axis: 0 | 1 = 0) {
  if (batch.kind !== "points") throw new Error("expected points");
  batch.positions = batch.positions.map((value, i) =>
    i % 2 === axis ? 20 + 30 * Math.floor(value / 70) : value,
  );
  return batch;
}

const SCENES: Record<string, { scene: () => Scene; options?: CandidateStoreOptions }> = {
  scatter: { scene: () => plot([points(COUNT, 3)]) },
  line: { scene: () => plot([line(COUNT, 5)]) },
  "line flipped": { scene: () => plot([line(COUNT, 5)]), options: { flip: true } },
  "points and line": { scene: () => plot([points(COUNT, 7), line(COUNT, 11, 1)]) },
  rects: { scene: () => plot([rects(COUNT, 13)]) },
  segments: { scene: () => plot([segments(COUNT, 17)]) },
  "segments flipped": { scene: () => plot([segments(COUNT, 17)]), options: { flip: true } },
  "points and filled band": { scene: () => plot([filledBand(COUNT), points(COUNT, 19, 0, 1)]) },
  "line and filled band": { scene: () => plot([filledBand(COUNT), line(COUNT, 47, 1)]) },
  "flat band with all values": { scene: () => plot([filledBand(COUNT)]), options: complete },
  "wavy band with all values": { scene: () => plot([wavyBand(COUNT, 61)]), options: complete },
  "wavy band with all values flipped": {
    scene: () => plot([wavyBand(COUNT, 61)]),
    options: { ...complete, flip: true },
  },
  "wavy band with some values": { scene: () => plot([wavyBand(COUNT, 61)]), options },
  "wavy band with exact hits": { scene: () => plot([wavyBand(COUNT, 61)]), options: exactHits },
  edges: { scene: () => plot([edges(600, 53)]) },
  "shapes with exact hits": {
    scene: () => plot([shapes(COUNT / 4, 59)]),
    options: exactHits,
  },
  "two panels": { scene: () => plot([points(COUNT, 23, 0), points(COUNT, 29, 1, 1)], 2) },
  "points in three columns": { scene: () => plot([inColumns(points(COUNT, 31))]) },
  "points in three rows, flipped": {
    scene: () => plot([inColumns(points(COUNT, 31), 1)]),
    options: { ...options, flip: true },
  },
  "points on a coarse grid": {
    scene: () => {
      const batch = points(COUNT, 31);
      if (batch.kind !== "points") throw new Error("expected points");
      batch.positions = batch.positions.map((value) => Math.round(value / 10) * 10);
      return plot([batch]);
    },
  },
};

function build(name: string) {
  const entry = SCENES[name]!;
  return { scene: entry.scene(), options: { ...options, ...entry.options } };
}

function probes(store: { x: Float32Array; y: Float32Array }) {
  const next = seeded(37);
  const result: [number, number][] = [];
  for (let i = 0; i < 16; i++) result.push([next() * 240 - 20, next() * 160 - 20]);
  // On a candidate, and at the radii of a search with several passes.
  for (const offset of [0, 1.5, -1.5, 6, -6, 24]) {
    const id = Math.floor(next() * store.x.length);
    result.push([store.x[id]! + offset, store.y[id]!], [store.x[id]!, store.y[id]! + offset]);
  }
  return result;
}

/**
 * The same search through `findNearest`, with every candidate on the shortlist.
 * The topmost mark must win a tie although the lowest id comes first.
 */
function scanEveryCandidate(plotScene: Scene, storeOptions: CandidateStoreOptions) {
  const indexes = buildCandidateStoreIndexes(plotScene, storeOptions);
  const every = Array.from({ length: indexes.n }, (_, i) => i);
  return searchWith(plotScene, storeOptions, {
    shortlistNearest: () => every,
    anchorsAround: () => [],
    filledAcross: () => every,
    closestAlong: { x: () => Infinity, y: () => Infinity, auto: () => Infinity },
    firstNearestRadius: (_mode, maxDistance) => maxDistance,
    addExtendedIntersecting: () => {},
  }).search;
}

/** `findNearest` over fresh indexes. It counts the coordinates that a search reads. */
function searchWith(
  plotScene: Scene,
  storeOptions: CandidateStoreOptions,
  query?: Parameters<typeof findNearest>[0]["query"],
) {
  const indexes = buildCandidateStoreIndexes(plotScene, storeOptions);
  const hit = createHitGeometry(indexes);
  const spatial = buildSpatialIndex(indexes, hit);
  let reads = 0;
  const counted = (values: Float32Array) =>
    new Proxy(values, {
      get(target, key) {
        reads++;
        return Reflect.get(target, key) as unknown;
      },
    });
  const [xs, ys] = [counted(indexes.xs), counted(indexes.ys)];
  const search = (
    px: number,
    py: number,
    request: { mode: CandidateInspectMode; maxDistance: number; panelId?: string },
  ) =>
    findNearest(
      {
        flip: indexes.flip,
        autoModes: indexes.autoModes,
        hasX: indexes.hasX,
        hasY: indexes.hasY,
        xs,
        ys,
        filledSpanStart: spatial.filledSpanStart,
        filledSpanEnd: spatial.filledSpanEnd,
        probe: hit.probePoint(px, py),
        panelIds: indexes.panelIds,
        scene: plotScene,
        query: query ?? spatial,
        indexesFact: (id) => indexes.fact(id),
        isFilledPath: spatial.isFilledPath,
        batchIds: indexes.batchIds,
        barLayers: undefined,
        aabb: (id) => hit.aabb(id),
      },
      px,
      py,
      request,
    );
  return { search, reads: () => reads };
}

const summary = (match: { id: number; distance: number; mode: string } | null) =>
  match === null ? "none" : `${match.id} ${match.mode} ${match.distance}`;

// Math.hypot can differ in its last digit between machines.
const pinned = (match: { id: number; distance: number; mode: string } | null) =>
  match === null ? "none" : `${match.id} ${match.mode} ${match.distance.toPrecision(10)}`;

describe("nearest shortlist", () => {
  for (const name of Object.keys(SCENES)) {
    it(`equals a scan of every candidate: ${name}`, () => {
      const { scene: plotScene, options: storeOptions } = build(name);
      const store = buildCandidateStore(plotScene, storeOptions);
      const scan = scanEveryCandidate(plotScene, storeOptions);
      const panelIds = plotScene.panels.length > 1 ? [undefined, "panel:1"] : [undefined];
      for (const [px, py] of probes(store)) {
        for (const mode of MODES) {
          for (const maxDistance of [24, 1.5]) {
            for (const panelId of panelIds) {
              const search = { mode, maxDistance, ...(panelId === undefined ? {} : { panelId }) };
              expect(summary(store.nearest(px, py, search))).toBe(summary(scan(px, py, search)));
            }
          }
        }
      }
    });

    // Written on the code before the narrow shortlist: the scan above is a reference
    // for later changes, and this snapshot shows that the results did not change.
    it(`pins the result: ${name}`, () => {
      const { scene: plotScene, options: storeOptions } = build(name);
      const store = buildCandidateStore(plotScene, storeOptions);
      const results: Record<string, string[]> = {};
      for (const mode of MODES) {
        results[mode] = probes(store).map(([px, py]) =>
          pinned(store.nearest(px, py, { mode, maxDistance: 24 })),
        );
      }
      expect(results).toMatchSnapshot();
    });
  }

  /** The marks move to the corners, so that no mark is near the center. */
  function withGap(plotScene: Scene): Scene {
    const spread = (value: number, size: number) =>
      value < size / 2 ? value * 0.6 : size - (size - value) * 0.6;
    const move = (values: Float32Array) =>
      values.map((value, i) => spread(value, i % 2 === 0 ? 200 : 120));
    plotScene.batches = plotScene.batches.map((batch) =>
      batch.kind === "points" || batch.kind === "paths"
        ? { ...batch, positions: move(batch.positions) }
        : batch.kind === "segments"
          ? { ...batch, segments: move(batch.segments) }
          : batch,
    );
    return plotScene;
  }

  // An omitted distance: the closest mark along x wins at any distance.
  const unlimited = { mode: "auto", maxDistance: -Infinity } as const;
  const farther = [
    { mode: "auto", maxDistance: Infinity },
    { mode: "auto", maxDistance: 1e6 },
    { mode: "xy", maxDistance: Infinity },
    { mode: "xy", maxDistance: 1e6 },
  ] as const;

  it.each(Object.keys(SCENES))("equals a scan of every candidate in a gap: %s", (name) => {
    const { scene: plotScene, options: storeOptions } = build(name);
    withGap(plotScene);
    const store = buildCandidateStore(plotScene, storeOptions);
    const scan = scanEveryCandidate(plotScene, storeOptions);
    for (const px of [61, 85, 100, 118, 139]) {
      for (const py of [2, 37, 60, 83, 118]) {
        for (const panel of [{}, { panelId: "panel:0" }, { panelId: "panel:1" }]) {
          for (const distance of [unlimited, ...farther]) {
            const search = { ...distance, ...panel };
            expect(summary(store.nearest(px, py, search))).toBe(summary(scan(px, py, search)));
          }
        }
      }
    }
  });

  it.each([false, true])("reads few vertices of a line in a gap (flip: %p)", (flip) => {
    const store = searchWith(withGap(plot([line(COUNT, 5)])), { ...complete, flip });
    expect(store.search(100, 60, unlimited)?.distance).toBeGreaterThan(20);
    expect(store.reads()).toBeLessThan(COUNT / 10);
  });

  it.each(farther)("reads few marks when the distance is larger than the chart: %j", (distance) => {
    const store = searchWith(plot([line(COUNT, 5)]), complete);
    expect(store.search(100, 60, distance)).not.toBeNull();
    expect(store.reads()).toBeLessThan(COUNT / 10);
  });

  it.each(["x", "y"] as const)("%s mode reads few of the marks at one position", (mode) => {
    const count = 20_000;
    const columns = plot([inColumns(points(count, 31), mode === "x" ? 0 : 1)]);
    const store = searchWith(columns, complete);
    expect(store.search(52, 47, { mode, maxDistance: 24 })).not.toBeNull();
    expect(store.reads()).toBeLessThan(count / 10);
  });

  it("pins the result for NaN, negative, zero, infinite and extreme radii", () => {
    const { scene: plotScene, options: storeOptions } = build("points and line");
    const store = buildCandidateStore(plotScene, storeOptions);
    const [px, py] = [store.x[7]!, store.y[7]!];
    const results: Record<string, string> = {};
    for (const mode of MODES) {
      for (const maxDistance of [
        Number.NaN,
        -1,
        0,
        Number.POSITIVE_INFINITY,
        Number.MAX_VALUE,
        Number.MIN_VALUE,
      ]) {
        results[`${mode} ${maxDistance}`] = pinned(store.nearest(px, py, { mode, maxDistance }));
      }
    }
    expect(results).toMatchSnapshot();
  });

  function shortlist(plotScene: Scene, storeOptions: CandidateStoreOptions = complete) {
    const indexes = buildCandidateStoreIndexes(plotScene, storeOptions);
    return { indexes, query: buildSpatialIndex(indexes, createHitGeometry(indexes)) };
  }

  it("auto mode shortlists only the point anchors in hit reach on a scatter", () => {
    const { indexes, query } = shortlist(plot([points(COUNT, 3)]));
    const [px, py] = [100, 60];
    const reach = query.maxPointReach;
    let inReach = 0;
    for (let id = 0; id < indexes.n; id++) {
      if (Math.abs(indexes.xs[id]! - px) <= reach && Math.abs(indexes.ys[id]! - py) <= reach) {
        inReach++;
      }
    }
    expect(query.shortlistNearest(px, py, "auto", 24).length).toBe(inReach);
  });

  it("auto mode builds no tree of the boxes of a line, which only other searches read", () => {
    const store = buildCandidateStore(plot([points(COUNT, 7), line(COUNT, 11, 1)]), complete);
    const boxSize = spyOn(Math, "log2"); // one call for each box in a tree
    try {
      expect(store.nearest(100, 60, { mode: "auto", maxDistance: 24 })).not.toBeNull();
      expect(boxSize).not.toHaveBeenCalled();
      store.hitTest(100, 60);
      expect(boxSize).toHaveBeenCalledTimes(COUNT);
    } finally {
      boxSize.mockRestore();
    }
  });

  it("auto mode searches only the x strip on a line chart, and the y strip when flipped", () => {
    const radius = 24;
    // A vertex can reach the search box through its stroke and hit tolerance.
    const pad = radius + 5;
    const plain = shortlist(plot([line(COUNT, 5)]));
    for (const id of plain.query.shortlistNearest(100, 60, "auto", radius)) {
      expect(Math.abs(plain.indexes.xs[id]! - 100)).toBeLessThanOrEqual(pad);
    }
    const flipped = shortlist(plot([line(COUNT, 5)]), { ...complete, flip: true });
    // The line stays between y = 40 and y = 80, so a strip at y = 110 holds nothing.
    expect(flipped.query.shortlistNearest(100, 110, "auto", radius)).toEqual([]);
    const onLine = flipped.query.shortlistNearest(100, 60, "auto", radius);
    expect(onLine.length).toBeGreaterThan(0);
    for (const id of onLine) {
      expect(Math.abs(flipped.indexes.ys[id]! - 60)).toBeLessThanOrEqual(pad);
    }
  });

  it("the narrow pass holds about the same number of candidates at any chart size", () => {
    const sizes = [5000, 20_000, 80_000].map((count) => {
      const { query } = shortlist(plot([line(count, 41)]));
      const radius = query.firstNearestRadius("auto", 24);
      return query.shortlistNearest(100, 60, "auto", radius).length;
    });
    expect(Math.max(...sizes) / Math.min(...sizes)).toBeLessThan(1.5);
  });

  it("searches the full radius in one pass when more passes cannot help", () => {
    const large = shortlist(plot([points(COUNT, 3)])).query;
    expect(large.firstNearestRadius("xy", 24)).toBeLessThan(24);
    expect(large.firstNearestRadius("exact", 24)).toBe(24);
    // Exact-only anchors match at any radius, so auto mode needs one pass.
    expect(large.firstNearestRadius("auto", 24)).toBe(24);
    expect(shortlist(plot([line(COUNT, 5)])).query.firstNearestRadius("auto", 24)).toBeLessThan(24);
    expect(shortlist(plot([points(4096, 3)])).query.firstNearestRadius("xy", 24)).toBe(24);
    // Filled vertices are not anchors, so a chart of areas alone has nothing to narrow.
    expect(shortlist(plot([filledBand(COUNT)])).query.firstNearestRadius("xy", 24)).toBe(24);
  });

  it.each(["x", "y", "xy"] as const)(
    "%s mode widens its radius in steps beside a cluster",
    (mode) => {
      const batch = points(20_000, 43);
      if (batch.kind !== "points") throw new Error("expected points");
      // Every point is at least 3 px past the pointer on both axes.
      batch.positions = batch.positions.map((value) => 103 + value / 4);
      const store = searchWith(plot([batch]), complete);
      expect(store.search(100, 100, { mode, maxDistance: 24 })).not.toBeNull();
      const { indexes } = shortlist(plot([batch]));
      const inside = (id: number, axis: "x" | "y") =>
        (axis === "x" ? indexes.xs : indexes.ys)[id]! <= 124;
      let inFullRadius = 0;
      for (let id = 0; id < indexes.n; id++) {
        if ((mode === "y" || inside(id, "x")) && (mode === "x" || inside(id, "y"))) inFullRadius++;
      }
      // One pass over the full radius reads at least one coordinate of each.
      expect(store.reads()).toBeLessThan(inFullRadius);
    },
  );

  it("searches a narrow radius first when a filled band sits behind many anchors", () => {
    const band = shortlist(plot([filledBand(COUNT), points(COUNT, 19, 0, 1)])).query;
    const alone = shortlist(plot([points(COUNT, 19)])).query;
    expect(band.firstNearestRadius("xy", 24)).toBe(alone.firstNearestRadius("xy", 24));
  });

  const bands = { "all values": complete, "some values": options, "exact hits": exactHits };
  it.each(
    (["all values", "some values", "exact hits"] as const).flatMap((values) =>
      (["auto", "x", "y", "xy"] as const).flatMap((mode) =>
        [false, true].map((flip) => [mode, values, flip] as const),
      ),
    ),
  )("%s mode reads few vertices of a filled band (%s, flip: %p)", (mode, values, flip) => {
    // Auto mode with exact hits measures each vertex of the area under the pointer.
    if (mode === "auto" && values === "exact hits") return;
    const count = 20_000;
    const store = searchWith(plot([wavyBand(count, 61)]), { ...bands[values], flip });
    expect(store.search(100, 50, { mode, maxDistance: 5 })).not.toBeNull();
    // A scan of the band reads at least one coordinate of each of the 20,000 vertices.
    expect(store.reads()).toBeLessThan(count / 2);
  });

  it.each(["xy", "auto"] as const)("%s mode shortlists only anchors inside the radius", (mode) => {
    // Many boxes cross the radius, but the distance is to the anchor.
    const nearest: CandidateStoreOptions = {
      datum: () => ({ xValue: 1, yValue: 1, autoMode: "xy" }),
    };
    const { indexes, query } = shortlist(plot([edges(600, 53)]), nearest);
    const ids = query.shortlistNearest(100, 60, mode, 24);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      expect(Math.abs(indexes.xs[id]! - 100)).toBeLessThanOrEqual(24);
      expect(Math.abs(indexes.ys[id]! - 60)).toBeLessThanOrEqual(24);
    }
  });

  it.each([false, true])("shortlists only marks with a value (flip: %p)", (flip) => {
    const { indexes, query } = shortlist(plot([line(COUNT, 5)]), { ...options, flip });
    for (const mode of ["x", "y"] as const) {
      const hasValue = mode === "y" ? indexes.hasY : indexes.hasX;
      const ids = query.anchorsAround(100, 60, mode, 24, 200);
      expect(ids.length).toBeGreaterThan(0);
      expect(ids.filter((id) => hasValue[id] === 0)).toEqual([]);
    }
  });

  it("auto mode shortlists marks that match along x only inside the strip", () => {
    const alongX: CandidateStoreOptions = {
      datum: () => ({ xValue: 1, yValue: 1, autoMode: "x" }),
    };
    const { query } = shortlist(plot([edges(600, 53)]), alongX);
    const auto = query.shortlistNearest(100, 60, "auto", 24);
    expect(auto).toEqual(query.anchorsAround(100, 60, "x", 24, 1e30));
  });

  it("auto mode shortlists marks with exact hits only under the pointer", () => {
    for (const batch of [shapes(COUNT / 4, 59), rects(COUNT, 13)]) {
      const { query } = shortlist(plot([batch]), exactHits);
      for (const [px, py] of [
        [100, 60],
        [31, 17],
        [170, 99],
      ] as const) {
        const auto = query.shortlistNearest(px, py, "auto", 24);
        expect(auto).toEqual(query.shortlistNearest(px, py, "exact", 24));
      }
    }
  });
});
