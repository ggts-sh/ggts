import { fromAny } from "@total-typescript/shoehorn";
import { beforeAll, describe, expect, it } from "vitest";

import { registerAll, renderToSVGString, runPipeline } from "@ggts-sh/core";
import { drawStratum } from "@ggts-sh/core/dom";
import type { PortableSpec } from "@ggts-sh/spec";

import Batch from "../../src/lib/scene/Batch.svelte";
import { render } from "../helpers/render.js";

beforeAll(() => {
  registerAll();
});

const theme = fromAny({ ink: "#111111", accent: "#336699", interactionMuted: 0.36 });

describe("Batch mapped style vectors", () => {
  it("renders per-point size, alpha, and finite shape", () => {
    const { container } = render(Batch, {
      batch: fromAny({
        kind: "points",
        layerIndex: 0,
        panelIndex: 0,
        positions: Float32Array.from([10, 10, 20, 20]),
        rowIndex: Uint32Array.from([0, 1]),
        size: 2,
        sizes: Float32Array.from([2, 8]),
        alpha: 1,
        alphas: Float32Array.from([0.25, 0.75]),
        shape: "circle",
        shapeIndexes: Uint8Array.from([0, 3]),
        fill: "red",
      }),
      theme,
    });
    const circle = container.querySelector("circle.gg-shape-circle");
    const diamond = container.querySelector("path.gg-shape-diamond");
    expect(circle?.getAttribute("r")).toBe("2");
    expect(circle?.getAttribute("opacity")).toBe("0.25");
    expect(diamond?.getAttribute("d")).toContain("20 10");
    expect(diamond?.getAttribute("opacity")).toBe("0.75");
  });

  it("renders circle-open as a stroked ring, not a filled dot", () => {
    const { container } = render(Batch, {
      batch: fromAny({
        kind: "points",
        layerIndex: 0,
        panelIndex: 0,
        positions: Float32Array.from([10, 10]),
        rowIndex: Uint32Array.from([0]),
        size: 3.5,
        alpha: 1,
        shape: "circle-open",
        fill: "#2c5282",
      }),
      theme,
    });
    const ring = container.querySelector("circle.gg-shape-circle-open");
    expect(ring).not.toBeNull();
    expect(ring?.getAttribute("fill")).toBe("none");
    expect(ring?.getAttribute("stroke")).toBe("#2c5282");
    expect(Number(ring?.getAttribute("stroke-width"))).toBeGreaterThanOrEqual(1);
  });

  it("renders per-subpath linewidth, alpha, and dash pattern", () => {
    const { container } = render(Batch, {
      batch: fromAny({
        kind: "paths",
        layerIndex: 0,
        panelIndex: 0,
        positions: Float32Array.from([0, 0, 10, 10, 0, 10, 10, 20]),
        rowIndex: Uint32Array.from([0, 1, 2, 3]),
        pathOffsets: Uint32Array.from([0, 2, 4]),
        strokes: ["red", "blue"],
        linewidth: 1,
        linewidths: Float32Array.from([1, 5]),
        alpha: 1,
        alphas: Float32Array.from([0.3, 0.9]),
        linetypeIndexes: Uint8Array.from([0, 1]),
        curve: "linear",
      }),
      theme,
    });
    const paths = [...container.querySelectorAll("g.gg-paths > path")];
    expect(paths.map((path) => path.getAttribute("stroke-width"))).toEqual(["1", "5"]);
    expect(paths.map((path) => path.getAttribute("stroke-dasharray"))).toEqual([null, "6 4"]);
    expect(paths.map((path) => path.getAttribute("opacity"))).toEqual(["0.3", "0.9"]);
  });

  it("applies constant point alpha via inherited fill-opacity/stroke-opacity without group opacity (#2072)", () => {
    const { container } = render(Batch, {
      batch: fromAny({
        kind: "points",
        layerIndex: 0,
        panelIndex: 0,
        positions: Float32Array.from([20, 20, 20, 20, 60, 20]),
        rowIndex: Uint32Array.from([0, 1, 2]),
        size: 6,
        alpha: 0.2,
        shape: "circle",
        fill: "#0f172a",
      }),
      theme,
    });
    const group = container.querySelector("g.gg-batch.gg-points");
    expect(group?.getAttribute("opacity")).toBeNull();
    expect(group?.getAttribute("fill-opacity")).toBe("0.2");
    expect(group?.getAttribute("stroke-opacity")).toBe("0.2");
  });
});

describe("overplotted constant-alpha point density compositing (#2072)", () => {
  const spec = fromAny<PortableSpec>({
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
  });

  it("accumulates overlapping point alpha in Canvas pixel output", () => {
    const model = runPipeline(spec, { width: 400, height: 200 });
    const panel = model.scene.panels[0];
    const points = model.scene.batches.find((b) => b.kind === "points");
    if (points?.kind !== "points") throw new Error("expected points batch");

    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 200;
    const ctx = canvas.getContext("2d")!;
    drawStratum(ctx, model.scene, [points], (color) => color);

    const stackX = Math.round(panel.x + points.positions[0]);
    const stackY = Math.round(panel.y + points.positions[1]);
    const singleX = Math.round(panel.x + points.positions[10]);
    const singleY = Math.round(panel.y + points.positions[11]);

    const stackAlpha = ctx.getImageData(stackX, stackY, 1, 1).data[3];
    const singleAlpha = ctx.getImageData(singleX, singleY, 1, 1).data[3];

    // 1 point at 0.2 -> ~51; 5 coincident points at 0.2 -> 1 - 0.8^5 = 0.672 -> ~171.
    expect(singleAlpha).toBeGreaterThanOrEqual(45);
    expect(singleAlpha).toBeLessThanOrEqual(58);
    expect(stackAlpha).toBeGreaterThan(singleAlpha * 2.5);
  });

  it("accumulates overlapping point alpha in rasterized SVG pixel output", async () => {
    const model = runPipeline(spec, { width: 400, height: 200 });
    const panel = model.scene.panels[0];
    const points = model.scene.batches.find((b) => b.kind === "points");
    if (points?.kind !== "points") throw new Error("expected points batch");

    const svg = renderToSVGString(spec, { width: 400, height: 200 });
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
      const canvas = document.createElement("canvas");
      canvas.width = 400;
      canvas.height = 200;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);

      const stackX = Math.round(panel.x + points.positions[0]);
      const stackY = Math.round(panel.y + points.positions[1]);
      const singleX = Math.round(panel.x + points.positions[10]);
      const singleY = Math.round(panel.y + points.positions[11]);

      // SVG paper is white (#ffffff); darker RGB means higher accumulated ink opacity.
      const stackLuma = ctx.getImageData(stackX, stackY, 1, 1).data[0];
      const singleLuma = ctx.getImageData(singleX, singleY, 1, 1).data[0];

      // 1 point over white (#0f172a at 0.2): R ~ 207; 5 points over white: R ~ 94.
      expect(singleLuma).toBeGreaterThan(180);
      expect(singleLuma).toBeLessThan(230);
      expect(stackLuma).toBeLessThan(singleLuma - 80);
    } finally {
      URL.revokeObjectURL(url);
    }
  });
});
