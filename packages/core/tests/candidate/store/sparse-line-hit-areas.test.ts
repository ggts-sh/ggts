/**
 * Sparse x-snapping marks keep a target between their vertices when inspection
 * uses the default distance. An authored distance still creates gaps.
 */
import { describe, expect, it } from "bun:test";

import type { RenderModel } from "../../../src/index.js";
import { normalizeInteractionConfig } from "../../../src/normalize-interaction-config.js";
import { runPipeline } from "../../../src/pipeline/run-pipeline.js";

const values = Array.from({ length: 6 }, (_, x) => ({ x, y: (x * 3) % 7 }));
const model = runPipeline(
  {
    data: { values },
    aes: { x: { field: "x" }, y: { field: "y" } },
    layers: [{ geom: "line" }],
  },
  { width: 600, height: 400 },
);

function nearestRow(
  plot: RenderModel,
  x: number,
  inspect: { maxDistance: number; unboundedAutoX?: boolean },
) {
  const panel = plot.scene.panels[0]!;
  return plot.viewport.panelAtOrOnly({ x, y: panel.y + panel.height / 2 })?.nearest(
    { x, y: panel.y + panel.height / 2 },
    {
      mode: "auto",
      maxDistance: inspect.maxDistance,
      ...(inspect.unboundedAutoX === true && { unboundedAutoX: true }),
    },
  )?.rowIndex;
}

describe("sparse line inspection", () => {
  it("keeps a target from the first point to the last with the default distance", () => {
    const inspect = normalizeInteractionConfig({ inspect: true }).inspect!;
    const xs = Array.from(model.candidates.x);
    const missing: number[] = [];
    for (let x = Math.ceil(xs[0]!); x <= xs.at(-1)!; x++) {
      if (nearestRow(model, x, inspect) === undefined) missing.push(x);
    }
    expect(missing).toEqual([]);
  });

  it("does not keep a target outside the panel", () => {
    const inspect = normalizeInteractionConfig({ inspect: true }).inspect!;
    expect(nearestRow(model, model.scene.panels[0]!.x - 100, inspect)).toBeUndefined();
  });

  it("keeps gaps when maxDistance is explicit", () => {
    const inspect = normalizeInteractionConfig({ inspect: { maxDistance: 1 } }).inspect!;
    const xs = Array.from(model.candidates.x);
    const middle = (xs[0]! + xs[1]!) / 2;
    expect(nearestRow(model, xs[1]!, inspect)).toBe(1);
    expect(nearestRow(model, middle, inspect)).toBeUndefined();
  });
});
