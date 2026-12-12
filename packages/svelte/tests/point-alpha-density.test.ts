/**
 * Cross-renderer browser pixel tests for constant point alpha compositing (#2072).
 * Verifies real browser rasterization for both Canvas (`drawStratum`) and SVG
 * (`renderToSVGString`): overlapping constant-alpha points accumulate opacity,
 * and interleaved multi-color points blend symmetrically in row order.
 */
import { beforeAll, describe, expect, it } from "vitest";

import { registerAll, renderToSVGString, runPipeline } from "@ggts-sh/core";
import { drawStratum } from "@ggts-sh/core/dom";
import type { SpecInput } from "@ggts-sh/spec/portable";

const WIDTH = 400;
const HEIGHT = 200;

beforeAll(() => {
  registerAll();
});

function createContext(): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  return canvas.getContext("2d")!;
}

async function rasterizeSvg(svg: string): Promise<CanvasRenderingContext2D> {
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise<void>((resolveImg, rejectImg) => {
      img.addEventListener(
        "load",
        () => {
          resolveImg();
        },
        { once: true },
      );
      img.addEventListener(
        "error",
        () => {
          rejectImg(new Error("failed to decode SVG image"));
        },
        { once: true },
      );
      img.src = url;
    });
    const ctx = createContext();
    ctx.drawImage(img, 0, 0);
    return ctx;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function pointPixelCoords(spec: SpecInput, pointIndex: number): { x: number; y: number } {
  const model = runPipeline(spec, { width: WIDTH, height: HEIGHT });
  const panel = model.scene.panels[0];
  const points = model.scene.batches.find((b) => b.kind === "points");
  if (points?.kind !== "points") throw new Error("expected points batch");
  return {
    x: Math.round(panel.x + points.positions[pointIndex * 2]),
    y: Math.round(panel.y + points.positions[pointIndex * 2 + 1]),
  };
}

describe("overplotted constant-alpha point density compositing (#2072)", () => {
  const densitySpec: SpecInput = {
    data: {
      values: [
        { x: 1, y: 1 },
        { x: 1, y: 1 },
        { x: 1, y: 1 },
        { x: 1, y: 1 },
        { x: 1, y: 1 },
        { x: 2, y: 1 },
      ],
    },
    layers: [
      {
        geom: "point",
        aes: { x: { field: "x" }, y: { field: "y" } },
        params: { size: 6, alpha: 0.2, color: "#0f172a" },
      },
    ],
  };

  it("accumulates overlapping point alpha in Canvas pixel output", () => {
    const model = runPipeline(densitySpec, { width: WIDTH, height: HEIGHT });
    const points = model.scene.batches.find((b) => b.kind === "points");
    if (points?.kind !== "points") throw new Error("expected points batch");

    const ctx = createContext();
    drawStratum(ctx, model.scene, [points], (color) => color);

    const stack = pointPixelCoords(densitySpec, 0);
    const single = pointPixelCoords(densitySpec, 5);
    const stackAlpha = ctx.getImageData(stack.x, stack.y, 1, 1).data[3];
    const singleAlpha = ctx.getImageData(single.x, single.y, 1, 1).data[3];

    // 1 point at 0.2 -> ~51; 5 coincident points at 0.2 -> 1 - 0.8^5 = 0.672 -> ~171.
    expect(singleAlpha).toBeGreaterThanOrEqual(45);
    expect(singleAlpha).toBeLessThanOrEqual(58);
    expect(stackAlpha).toBeGreaterThan(singleAlpha * 2.5);
  });

  it("accumulates overlapping point alpha in rasterized SVG pixel output", async () => {
    const svg = renderToSVGString(densitySpec, { width: WIDTH, height: HEIGHT });
    const ctx = await rasterizeSvg(svg);

    const stack = pointPixelCoords(densitySpec, 0);
    const single = pointPixelCoords(densitySpec, 5);
    // SVG paper is white (#ffffff); darker RGB means higher accumulated ink opacity.
    const stackLuma = ctx.getImageData(stack.x, stack.y, 1, 1).data[0];
    const singleLuma = ctx.getImageData(single.x, single.y, 1, 1).data[0];

    // 1 point over white (#0f172a at 0.2): R ~ 207; 5 points over white: R ~ 94.
    expect(singleLuma).toBeGreaterThan(180);
    expect(singleLuma).toBeLessThan(230);
    expect(stackLuma).toBeLessThan(singleLuma - 80);
  });

  it("blends interleaved multi-color overplotted points symmetrically on Canvas and SVG", async () => {
    // 20 interleaved red + 20 blue points at (1, 1) with alpha = 0.2.
    // Row-order compositing blends to purple (~rgb(113, 0, 142)); bucketing by
    // color would paint 20 blues over 20 reds (~rgb(3, 0, 252)), erasing red.
    const interleavedSpec: SpecInput = {
      data: {
        values: [
          ...Array.from({ length: 40 }, (_, i) => ({
            x: 1,
            y: 1,
            cls: i % 2 === 0 ? "red" : "blue",
          })),
          { x: 2, y: 1, cls: "red" },
        ],
      },
      aes: { x: "x", y: "y", color: "cls" },
      layers: [{ geom: "point", params: { size: 8, alpha: 0.2 } }],
      scales: {
        color: { type: "manual", domain: ["red", "blue"], range: ["#ff0000", "#0000ff"] },
      },
    };
    const model = runPipeline(interleavedSpec, { width: WIDTH, height: HEIGHT });
    const points = model.scene.batches.find((b) => b.kind === "points");
    if (points?.kind !== "points") throw new Error("expected points batch");
    const stack = pointPixelCoords(interleavedSpec, 0);

    const canvasCtx = createContext();
    drawStratum(canvasCtx, model.scene, [points], (color) => color);
    const canvasPixel = canvasCtx.getImageData(stack.x, stack.y, 1, 1).data;
    // Canvas pixel is unpremultiplied RGBA: ~rgb(113, 0, 142) with alpha ~255.
    expect(canvasPixel[0]).toBeGreaterThan(90);
    expect(canvasPixel[2]).toBeGreaterThan(110);
    expect(canvasPixel[1]).toBeLessThan(15);

    const svgCtx = await rasterizeSvg(
      renderToSVGString(interleavedSpec, { width: WIDTH, height: HEIGHT }),
    );
    const svgPixel = svgCtx.getImageData(stack.x, stack.y, 1, 1).data;
    expect(svgPixel[0]).toBeGreaterThan(90);
    expect(svgPixel[2]).toBeGreaterThan(110);
    expect(svgPixel[1]).toBeLessThan(15);
  });
});
