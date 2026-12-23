import { expect, it } from "bun:test";

import {
  anchorsFromCandidateKeys,
  consumeIntervalKeys,
  recomputePanelIntervalFromLookup,
  recomputePanelIntervalProjection,
} from "../src/interaction-entry.js";
import { buildInteractionMasks } from "../src/interaction-mask.js";
import type { GeometryBatch } from "../src/scene.js";

const VERTICES = 1000;
const ROWS = 1000;

/** Two curves. All vertices of a curve share one list of source rows, as a density does. */
function curves() {
  let reads = 0;
  const list = (first: number): readonly number[] =>
    new Proxy(
      Array.from({ length: ROWS }, (_, row) => first + row),
      {
        get(target, key, receiver) {
          if (typeof key === "string" && /^\d+$/.test(key)) reads++;
          return Reflect.get(target, key, receiver) as unknown;
        },
      },
    );
  const lists = [list(0), list(ROWS)];
  const candidates = Array.from({ length: 2 * VERTICES }, (_, id) => {
    const curve = Math.floor(id / VERTICES);
    return {
      batchIndex: 0,
      primitiveIndex: id,
      panelId: "panel",
      kind: "paths",
      x: id % VERTICES,
      y: curve,
      xValue: id % VERTICES,
      lineage: curve,
      rowIndex: null,
      keys: lists[curve]!,
    };
  });
  return { candidates, reads: () => reads };
}

const second = Array.from({ length: ROWS }, (_, row) => ROWS + row);
const domains = { x: { kind: "continuous", domain: [0, VERTICES] } } as const;
const interval = { panelId: "panel", domains, keys: second };
const panels = [{ id: "panel" }];
const both = Array.from({ length: 2 * ROWS }, (_, row) => row);

it("reads the shared rows of a curve one time for the focus masks", () => {
  const { candidates, reads } = curves();
  const batch = {
    kind: "paths",
    layerIndex: 0,
    panelIndex: 0,
    pathOffsets: Uint32Array.of(0, VERTICES, 2 * VERTICES),
  } as unknown as GeometryBatch;
  const [mask] = buildInteractionMasks([batch], second, candidates);
  expect([mask!.isFocused(0), mask!.isFocused(1)]).toEqual([false, true]);
  expect(reads()).toBeLessThanOrEqual(2 * ROWS);
});

it("reads the shared rows of a curve one time for the anchors", () => {
  const { candidates, reads } = curves();
  const anchors = anchorsFromCandidateKeys(candidates, second);
  expect(anchors).toHaveLength(VERTICES);
  expect(anchors.every((anchor) => anchor.y === 1)).toBe(true);
  expect(reads()).toBeLessThanOrEqual(2 * ROWS);
});

for (const [preset, expected] of [
  ["independent", second],
  ["cross-panel", both],
] as const) {
  it(`reads the shared rows of a curve one time for a brush: ${preset}`, () => {
    const { candidates, reads } = curves();
    const records = [{ ...interval, preset }];
    expect(consumeIntervalKeys({ records, panels, candidates })).toEqual(expected);
    expect(reads()).toBeLessThanOrEqual(2 * ROWS);
  });
}

it("reads the shared rows of a curve one time for exact bounds", () => {
  const list = curves();
  const input = { panelId: "panel", domains };
  expect(recomputePanelIntervalProjection({ ...input, candidates: list.candidates }).keys).toEqual(
    both,
  );
  expect(list.reads()).toBeLessThanOrEqual(2 * ROWS);

  const store = curves();
  expect(
    recomputePanelIntervalFromLookup({
      ...input,
      size: store.candidates.length,
      candidate: (id) => store.candidates[id]!,
      lineageKeys: () => [],
    }).keys,
  ).toEqual(both);
  expect(store.reads()).toBeLessThanOrEqual(2 * ROWS);
});
