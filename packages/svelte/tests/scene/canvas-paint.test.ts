/** `paintStratum` of core on real canvases. */
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildInteractionMasks } from "../../../core/src/interaction-mask.js";
import { type RenderModel } from "@ggts-sh/core";
import { paintStratum } from "@ggts-sh/core/dom";
import { collectSemanticMarks } from "@ggts-sh/core/interaction";
import type { PortableSpec } from "@ggts-sh/spec";

import { modelFor } from "../helpers/model.js";

const rows = Array.from({ length: 60 }, (_, i) => ({
  x: (i * 7) % 20,
  y: (i * 11) % 13,
  g: `g${i % 3}`,
  size: 1 + (i % 9),
}));
const spec = (layer: object, more: object = {}): PortableSpec =>
  ({
    data: { values: rows },
    aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "g" } },
    layers: [{ render: "canvas", ...layer }],
    ...more,
  }) as PortableSpec;

const masksOf = (model: RenderModel, focused: readonly number[]) =>
  buildInteractionMasks(
    model.scene.batches,
    focused,
    collectSemanticMarks(model.candidates, ({ rowIndex }) => (rowIndex === null ? [] : [rowIndex])),
  );
const paint = (canvas: HTMLCanvasElement, model: RenderModel, focused: readonly number[]) =>
  paintStratum(canvas, model.scene, model.scene.batches, masksOf(model, focused));

/** The largest difference of one color channel, each weighted with its alpha. */
function difference(a: HTMLCanvasElement, b: HTMLCanvasElement): number {
  expect([a.width, a.height]).toEqual([b.width, b.height]);
  const [p, q] = [a, b].map((c) => c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data);
  let largest = 0;
  for (let i = 0; i < p.length; i++) {
    const weight = (data: Uint8ClampedArray) => (i % 4 === 3 ? 1 : data[i - (i % 4) + 3] / 255);
    largest = Math.max(largest, Math.abs(p[i] * weight(p) - q[i] * weight(q)));
  }
  return largest;
}

afterEach(() => {
  vi.restoreAllMocks();
});

/** Calls on the canvas itself: a full draw clears all of it, a small one copies its region. */
function calls(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const clear = vi.spyOn(ctx, "clearRect");
  const copy = vi.spyOn(ctx, "drawImage");
  return () => {
    const seen = { clear: clear.mock.calls.length, copy: copy.mock.calls.length };
    clear.mockClear();
    copy.mockClear();
    return seen;
  };
}
const NOTHING = { clear: 0, copy: 0 };
const FULL = { clear: 1, copy: 0 };
const REGION = { clear: 1, copy: 1 };

describe("paintStratum", () => {
  // Translucent points: opaque ones share one path, and each new path changes their edges a little.
  it.each([
    ["points", spec({ geom: "point", params: { size: 4, alpha: 0.6 } }), 1],
    ["points on a finer screen", spec({ geom: "point", params: { alpha: 0.6 } }), 1.25],
    [
      "sizes and shapes",
      spec({
        geom: "point",
        aes: { size: { field: "size" }, shape: { field: "g" } },
        params: { alpha: 0.6 },
      }),
      2,
    ],
    [
      "facets",
      spec({ geom: "point", params: { alpha: 0.6 } }, { facet: { wrap: { field: "g" } } }),
      1,
    ],
    ["tiles", spec({ geom: "tile", params: { color: "#000", linewidth: 3 } }), 1.5],
  ])("draws only the region around the marks whose focus changed: %s", (_, plot, ratio) => {
    vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(ratio);
    const model = modelFor(plot);
    const canvas = document.createElement("canvas");
    paint(canvas, model, [1, 2, 3]);
    const drawn = calls(canvas);
    for (const focused of [
      [1, 2, 3, 40],
      [1, 2, 3, 53],
      [1, 2, 3],
      [1, 2, 3, 40],
    ]) {
      paint(canvas, model, focused);
      expect(drawn()).toEqual(REGION);
    }
    // Edge pixels may differ a little. A mark that is not drawn again differs by about 100.
    const fresh = document.createElement("canvas");
    paint(fresh, model, [1, 2, 3, 40]);
    expect(difference(canvas, fresh)).toBeLessThanOrEqual(32);
  });

  it("skips the muted points outside the region", () => {
    const model = modelFor(spec({ geom: "point" }));
    const canvas = document.createElement("canvas");
    paint(canvas, model, [1]);
    const circles = vi.spyOn(CanvasRenderingContext2D.prototype, "arc");
    paint(canvas, model, [1, 40]);
    expect(circles.mock.calls.length).toBeGreaterThan(0);
    expect(circles.mock.calls.length).toBeLessThan(rows.length);
  });

  it("draws nothing for equal masks", () => {
    const model = modelFor(spec({ geom: "point" }));
    const canvas = document.createElement("canvas");
    paint(canvas, model, [1]);
    const drawn = calls(canvas);
    expect(paint(canvas, model, [1])).toBe(true);
    expect(drawn()).toEqual(NOTHING);
  });

  it("draws all marks for changes far apart, no masks, a new screen, and a repaint", () => {
    const model = modelFor(spec({ geom: "point" }));
    const { scene } = model;
    const canvas = document.createElement("canvas");
    paint(canvas, model, [1]);
    const drawn = calls(canvas);
    paint(
      canvas,
      model,
      rows.map((_, i) => i),
    );
    expect(drawn()).toEqual(FULL);
    paintStratum(canvas, scene, scene.batches, []);
    expect(drawn()).toEqual(FULL);
    vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(3);
    paintStratum(canvas, scene, scene.batches, []);
    expect(drawn()).toEqual(FULL);
    paintStratum(canvas, scene, scene.batches, [], true);
    expect(drawn()).toEqual(FULL);
    paintStratum(
      canvas,
      scene,
      scene.batches.map((batch) => ({ ...batch })),
      [],
    );
    expect(drawn()).toEqual(FULL);
  });

  it("draws all marks of a canvas with lines, but nothing for equal masks", () => {
    const layers = ["line", "point"].map((geom) => ({ geom, render: "canvas" }));
    const model = modelFor(spec({}, { layers }));
    const canvas = document.createElement("canvas");
    paint(canvas, model, [1, 2, 3]);
    const drawn = calls(canvas);
    paint(canvas, model, [1, 2, 3, 40]);
    expect(drawn()).toEqual(FULL);
    paint(canvas, model, [1, 2, 3, 40]);
    expect(drawn()).toEqual(NOTHING);
  });

  it("draws all marks when the browser gives no second canvas", () => {
    const model = modelFor(spec({ geom: "point" }));
    const canvas = document.createElement("canvas");
    paint(canvas, model, [1]);
    const drawn = calls(canvas);
    const create = vi.spyOn(document, "createElement").mockImplementation(() => {
      create.mockRestore();
      const layer = document.createElement("canvas");
      vi.spyOn(layer, "getContext").mockReturnValue(null);
      return layer;
    });
    expect(paint(canvas, model, [1, 40])).toBe(true);
    expect(drawn()).toEqual(FULL);
  });

  it("skips a mark without a place", () => {
    const model = modelFor(spec({ geom: "point" }));
    const batch = model.scene.batches[0];
    if (batch.kind === "points") batch.positions[80] = NaN;
    const canvas = document.createElement("canvas");
    paint(canvas, model, [1]);
    const drawn = calls(canvas);
    paint(canvas, model, [1, 40]);
    expect(drawn()).toEqual(NOTHING);
    paint(canvas, model, [1, 41]);
    expect(drawn()).toEqual(REGION);
  });

  it("returns false without a 2d context", () => {
    const model = modelFor(spec({ geom: "point" }));
    const canvas = document.createElement("canvas");
    vi.spyOn(canvas, "getContext").mockReturnValue(null);
    expect(paint(canvas, model, [])).toBe(false);
  });
});
