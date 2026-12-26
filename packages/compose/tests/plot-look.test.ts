import { describe, expect, it } from "bun:test";

import { assemblePortableSpec, splitPlotLook } from "../src/index.js";

describe("splitPlotLook", () => {
  it("moves layout labels and theme into look while keeping legend titles on plot", () => {
    const spec = assemblePortableSpec({
      data: [{ x: 1, y: 2, cls: "a" }],
      aes: { x: "x", y: "y", color: "cls" },
      layers: [{ geom: "point" }],
      theme: "dark",
      labs: {
        title: "Chart Title",
        subtitle: "Subtitle",
        caption: "Source",
        x: "X Axis",
        y: "Y Axis",
        color: "Class",
      },
    });
    expect(spec).not.toBeNull();
    expect(spec!.labs).toBeDefined();

    const split = splitPlotLook(spec!, null);
    expect(split.look).toEqual({
      labs: spec!.labs!,
      theme: "dark",
    });
    expect(split.plot.theme).toBeUndefined();
    expect(split.plot.labs).toEqual({ color: "Class" });
  });

  it("reuses the drawn plot reference when only layout labels or theme change", () => {
    const rows = [{ x: 1, y: 2 }];
    const firstSpec = assemblePortableSpec({
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" }],
      theme: "default",
      labs: { title: "First" },
    });
    expect(firstSpec).not.toBeNull();
    const first = splitPlotLook(firstSpec!, null);

    const secondSpec = assemblePortableSpec({
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" }],
      theme: "dark",
      labs: { title: "Second", x: "Horizontal" },
      drawn: firstSpec,
    });
    expect(secondSpec).not.toBeNull();
    const second = splitPlotLook(secondSpec!, first.plot);

    expect(second.plot).toBe(first.plot);
    expect(second.look).toEqual({
      labs: { title: "Second", x: "Horizontal" },
      theme: "dark",
    });
  });

  it("returns a new plot object when structural spec fields change", () => {
    const rows = [{ x: 1, y: 2 }];
    const firstSpec = assemblePortableSpec({
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" }],
    });
    expect(firstSpec).not.toBeNull();
    const first = splitPlotLook(firstSpec!, null);

    const secondSpec = assemblePortableSpec({
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [{ geom: "line" }],
      drawn: firstSpec,
    });
    expect(secondSpec).not.toBeNull();
    const second = splitPlotLook(secondSpec!, first.plot);

    expect(second.plot).not.toBe(first.plot);
    expect(second.plot.layers[0]?.geom).toBe("line");
  });
});
