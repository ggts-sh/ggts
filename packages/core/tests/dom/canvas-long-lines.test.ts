import { describe, expect, it } from "bun:test";
import { fromPartial } from "@total-typescript/shoehorn";

import { drawBatch } from "../../src/dom/canvas-marks.ts";
import type { PathsBatch } from "../../src/scene.ts";
import type { ThemeTokens } from "../../src/theme.ts";
import { recordingContext, resolve } from "./canvas-fixtures.ts";

const theme = fromPartial<ThemeTokens>({ ink: "black", accent: "blue" });

function lineBatch(count: number, overrides: Partial<PathsBatch> = {}): PathsBatch {
  return {
    kind: "paths",
    layerIndex: 0,
    panelIndex: 0,
    positions: Float32Array.from({ length: count * 2 }, (_, i) => i),
    rowIndex: Uint32Array.from({ length: count }, (_, i) => i),
    pathOffsets: Uint32Array.of(0, count),
    strokes: ["#4e79a7"],
    linewidth: 2,
    alpha: 1,
    curve: "linear",
    ...overrides,
  };
}

/** Points of each stroke, as the index of the point in the line. */
function strokes(batch: PathsBatch): number[][] {
  const { ctx, calls } = recordingContext();
  drawBatch(ctx, batch, theme, resolve);
  const out: number[][] = [];
  for (const { name, args } of calls) {
    if (name === "moveTo") out.push([]);
    if (name === "moveTo" || name === "lineTo") out.at(-1)!.push(Number(args[0]) / 2);
  }
  expect(calls.filter(({ name }) => name === "stroke")).toHaveLength(out.length);
  return out;
}

describe("long canvas lines", () => {
  it("strokes a long opaque line in parts that share their end points", () => {
    for (const count of [4000, 4001, 4002, 5000]) {
      const parts = strokes(lineBatch(count));
      expect(parts.length).toBeGreaterThan(1);
      const joined = parts.flatMap((part, i) => {
        expect(part.length).toBeGreaterThan(1);
        if (i > 0) expect(part[0]).toBe(parts[i - 1]!.at(-1)!);
        return i === 0 ? part : part.slice(1);
      });
      expect(joined).toEqual(Array.from({ length: count }, (_, i) => i));
    }
  });

  it("strokes a short line once, and a line of one point", () => {
    expect(strokes(lineBatch(1000))).toHaveLength(1);
    expect(strokes(lineBatch(1))).toEqual([[0]]);
  });

  it("strokes a long line once when the shared points could show", () => {
    expect(strokes(lineBatch(5000, { alpha: 0.5 }))).toHaveLength(1);
    expect(strokes(lineBatch(5000, { strokes: ["rgba(0, 0, 0, 0.5)"] }))).toHaveLength(1);
    expect(strokes(lineBatch(5000, { linejoin: "miter" }))).toHaveLength(1);
    expect(strokes(lineBatch(5000, { linecap: "butt" }))).toHaveLength(1);
  });
});
