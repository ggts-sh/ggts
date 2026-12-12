import { describe, expect, it } from "bun:test";
import { fromPartial } from "@total-typescript/shoehorn";

import { drawBatch } from "../../src/dom/canvas-marks.ts";
import type { PointsBatch } from "../../src/scene.ts";
import type { ThemeTokens } from "../../src/theme.ts";
import { recordingContext, resolve } from "./canvas-fixtures.ts";

const theme = fromPartial<ThemeTokens>({ ink: "black", accent: "blue" });

function pointBatch(overrides: Partial<PointsBatch>): PointsBatch {
  return {
    kind: "points",
    layerIndex: 0,
    panelIndex: 0,
    positions: Float32Array.from([1, 1, 2, 2, 3, 3, 4, 4]),
    rowIndex: Uint32Array.from([0, 1, 2, 3]),
    size: 4,
    alpha: 1,
    shape: "circle",
    fill: null,
    ...overrides,
  };
}

describe("canvas point constant-alpha and embedded-alpha compositing (#2072)", () => {
  it("fills translucent single-color points individually so overplotted density accumulates", () => {
    const batch = pointBatch({
      positions: Float32Array.from([10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 50, 10]),
      rowIndex: Uint32Array.from([0, 1, 2, 3, 4, 5]),
      size: 6,
      alpha: 0.2,
      fill: "#0f172a",
    });
    const { ctx, calls } = recordingContext();
    drawBatch(ctx, batch, theme, resolve);

    const fills = calls.filter(({ name }) => name === "fill");
    expect(fills).toHaveLength(6);
    expect(fills.every(({ alpha }) => alpha === 0.2)).toBe(true);
    expect(calls.filter(({ name }) => name === "arc")).toHaveLength(6);
    expect(ctx.globalAlpha).toBe(1);
  });

  it("fills translucent indexed-circle batches directly per circle instead of flattening on a scratch bitmap", () => {
    const colors = ["#000001", "#000002", "#000003", "#000004", "#000005"];
    const perColor = 2_049;
    const n = colors.length * perColor;
    const positions = new Float32Array(n * 2);
    const indexes = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      positions[i * 2] = i % 800;
      positions[i * 2 + 1] = i % 500;
      indexes[i] = i % colors.length;
    }
    const batch = pointBatch({
      positions,
      rowIndex: Uint32Array.from({ length: n }, (_, i) => i),
      size: 1.5,
      alpha: 0.7,
      colorPalette: colors,
      colorIndexes: indexes,
    });
    const scratch = recordingContext();
    const target = recordingContext();
    target.ctx.globalAlpha = 0.8;
    const targetRecord = target.ctx as unknown as Record<string, unknown>;
    let drawImageCalls = 0;
    targetRecord["canvas"] = {
      width: 800,
      height: 500,
      ownerDocument: {
        createElement: () => ({
          width: 0,
          height: 0,
          getContext: () => scratch.ctx,
        }),
      },
    };
    targetRecord["getTransform"] = () => ({ a: 1, b: 0, c: 0, d: 1, e: 12, f: 34 });
    targetRecord["drawImage"] = () => {
      drawImageCalls++;
    };
    const resolved: string[] = [];
    drawBatch(target.ctx, batch, theme, (color) => {
      resolved.push(color);
      return color;
    });

    expect(drawImageCalls).toBe(0);
    expect(scratch.calls).toHaveLength(0);
    const targetFills = target.calls.filter(({ name }) => name === "fill");
    expect(targetFills).toHaveLength(n);
    expect(targetFills[0]?.alpha).toBeCloseTo(0.8 * 0.7);
    expect(target.calls.filter(({ name }) => name === "arc")).toHaveLength(n);
    expect(resolved.slice(1)).toEqual(colors);
    expect(target.ctx.globalAlpha).toBe(0.8);
  });

  it("fills translucent bucketed, palette-indexed, run-length, and non-circle points individually in row order", () => {
    const bucketed = pointBatch({
      positions: Float32Array.from([10, 10, 10, 10, 20, 20, 20, 20]),
      alpha: 0.25,
      colors: ["#111111", "#222222", "#111111", "#222222"],
    });
    const b = recordingContext();
    drawBatch(b.ctx, bucketed, theme, resolve);
    expect(b.calls.filter(({ name }) => name === "fill")).toHaveLength(4);
    expect(b.calls.filter(({ name }) => name === "arc").map(({ args }) => args[0])).toEqual([
      10, 10, 20, 20,
    ]);

    const indexed = pointBatch({
      alpha: 0.25,
      colorPalette: ["#ff0000", "#0000ff"],
      colorIndexes: Uint8Array.from([0, 1, 0, 1]),
    });
    const ix = recordingContext();
    drawBatch(ix.ctx, indexed, theme, resolve);
    expect(ix.calls.filter(({ name }) => name === "fill")).toHaveLength(4);
    expect(ix.calls.filter(({ name }) => name === "arc").map(({ args }) => args[0])).toEqual([
      1, 2, 3, 4,
    ]);

    const highColors = Array.from({ length: 67 }, (_, i) =>
      i < 3 ? "#111111" : `#0000${String(i).padStart(2, "0")}`,
    );
    const runs = pointBatch({
      positions: new Float32Array(highColors.length * 2),
      rowIndex: Uint32Array.from({ length: highColors.length }, (_, i) => i),
      size: 3,
      alpha: 0.3,
      colors: highColors,
    });
    const r = recordingContext();
    drawBatch(r.ctx, runs, theme, resolve);
    expect(r.calls.filter(({ name }) => name === "fill")).toHaveLength(highColors.length);

    const squares = pointBatch({
      positions: Float32Array.from([10, 10, 10, 10, 10, 10]),
      rowIndex: Uint32Array.from([0, 1, 2]),
      alpha: 0.2,
      shape: "square",
      fill: "#0f172a",
    });
    const sq = recordingContext();
    drawBatch(sq.ctx, squares, theme, resolve);
    expect(sq.calls.filter(({ name }) => name === "fill")).toHaveLength(3);
  });

  it("fills embedded-alpha CSS colors individually in row order even when batch alpha is 1", () => {
    for (const fill of [
      "#0f172a33",
      "#0008",
      "rgba(15, 23, 42, 0.2)",
      "rgb(15, 23, 42, 0.2)",
      "rgb(15 23 42 / 0.2)",
      "hsl(210, 50%, 40%, 0.2)",
    ]) {
      const batch = pointBatch({
        positions: Float32Array.from([10, 10, 10, 10, 10, 10]),
        rowIndex: Uint32Array.from([0, 1, 2]),
        size: 5,
        fill,
      });
      const { ctx, calls } = recordingContext();
      drawBatch(ctx, batch, theme, resolve);
      expect(calls.filter(({ name }) => name === "fill")).toHaveLength(3);
    }

    const indexedAlpha = pointBatch({
      colorPalette: ["#ff0000", "rgba(0, 0, 255, 0.2)"],
      colorIndexes: Uint8Array.from([0, 1, 0, 1]),
    });
    const ix = recordingContext();
    drawBatch(ix.ctx, indexedAlpha, theme, resolve);
    expect(ix.calls.filter(({ name }) => name === "fill")).toHaveLength(4);
    expect(ix.calls.filter(({ name }) => name === "arc").map(({ args }) => args[0])).toEqual([
      1, 2, 3, 4,
    ]);

    const bucketedAlpha = pointBatch({
      colors: ["#ff0000", "#0000ff33", "#ff0000", "#0000ff33"],
    });
    const bk = recordingContext();
    drawBatch(bk.ctx, bucketedAlpha, theme, resolve);
    expect(bk.calls.filter(({ name }) => name === "fill")).toHaveLength(4);
    expect(bk.calls.filter(({ name }) => name === "arc").map(({ args }) => args[0])).toEqual([
      1, 2, 3, 4,
    ]);
  });
});
