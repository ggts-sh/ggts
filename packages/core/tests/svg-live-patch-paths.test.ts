/** Patches of path marks with holes (packages/core/src/svg-live/patch-paths.ts). */
import { describe, expect, it } from "bun:test";

import type { PathsBatch } from "../src/scene.js";
import { patchPaths } from "../src/svg-live/patch-paths.js";
import { resolveTheme } from "../src/theme.js";

const PATHS = 40;
/** Each path is a square with a square hole: two rings of 4 vertices. */
const VERTICES = 8;

function shapes(ringStarts: Uint32Array): PathsBatch {
  const count = PATHS * VERTICES;
  return {
    kind: "paths",
    layerIndex: 0,
    panelIndex: 0,
    positions: Float32Array.from({ length: count * 2 }, (_, i) => (i * 7) % 90),
    pathOffsets: Uint32Array.from({ length: PATHS + 1 }, (_, i) => i * VERTICES),
    rowIndex: new Uint32Array(count),
    ringStarts,
    curve: "linear",
    closed: true,
    fills: Array.from({ length: PATHS }, () => "red"),
    strokes: Array.from({ length: PATHS }, () => "none"),
    linewidth: 1,
    alpha: 1,
  } as unknown as PathsBatch;
}

const holes = () => Uint32Array.from({ length: PATHS }, (_, i) => i * VERTICES + 4);

function patch(prev: PathsBatch, next: PathsBatch): (string | undefined)[] {
  const written: (string | undefined)[] = Array.from({ length: PATHS });
  const children = written.map((_, index) => ({
    tagName: "path",
    setAttribute(name: string, value: string) {
      if (name === "d") written[index] = value;
    },
    removeAttribute() {},
  }));
  const group = { children } as unknown as SVGGElement;
  const context = { theme: resolveTheme(), paintMode: "full", idScope: "" } as const;
  expect(patchPaths(group, prev, next, context)).toBe(true);
  return written;
}

describe("patchPaths with holes", () => {
  it("compares the holes of a batch once, not for each path", () => {
    let reads = 0;
    const counted = new Proxy(holes(), {
      get(target, key) {
        if (typeof key === "string" && /^\d+$/.test(key)) reads++;
        return Reflect.get(target, key) as unknown;
      },
    });
    expect(patch(shapes(holes()), shapes(counted)).every((d) => d === undefined)).toBe(true);
    expect(reads).toBe(PATHS);
  });

  it("draws the paths again when a hole starts at another vertex", () => {
    const moved = holes();
    moved[3]! += 1;
    const written = patch(shapes(holes()), shapes(moved));
    expect(written[3]).toContain("M");
  });
});
