import { describe, expect, it } from "bun:test";

import { assemblePortableSpec } from "../src/index.js";
import { splitPlotLook } from "../src/plot-look.js";

describe("splitPlotLook", () => {
  it("moves all labs, theme, and guides into look and omits them from plot", () => {
    const spec = assemblePortableSpec({
      data: [{ x: 1, y: 2, cls: "a" }],
      aes: { x: "x", y: "y", color: "cls" },
      layers: [{ geom: "point" }],
      plotLayers: [
        { kind: "theme", value: "dark" },
        {
          kind: "labs",
          value: {
            title: "Chart Title",
            subtitle: "Subtitle",
            caption: "Source",
            x: "X Axis",
            y: "Y Axis",
            color: "Class",
          },
        },
        {
          kind: "guides",
          value: {
            color: { type: "legend", title: "Legend Class", position: "bottom" },
          },
        },
      ],
    });
    expect(spec).not.toBeNull();
    expect(spec!.labs).toBeDefined();
    expect(spec!.guides).toBeDefined();

    const split = splitPlotLook(spec!, null);
    expect(split.look).toEqual({
      labs: spec!.labs!,
      theme: "dark",
      guides: spec!.guides!,
    });
    expect(split.plot.theme).toBeUndefined();
    expect(split.plot.labs).toBeUndefined();
    expect(split.plot.guides).toBeUndefined();
  });

  it("reuses the drawn plot reference when only labs, legend titles, theme, or guides change", () => {
    const rows = [{ x: 1, y: 2, cls: "a" }];
    const firstSpec = assemblePortableSpec({
      data: rows,
      aes: { x: "x", y: "y", color: "cls" },
      layers: [{ geom: "point" }],
      plotLayers: [
        { kind: "theme", value: "default" },
        { kind: "labs", value: { title: "First", color: "Group A" } },
        { kind: "guides", value: { color: { type: "legend", title: "First Legend" } } },
      ],
    });
    expect(firstSpec).not.toBeNull();
    const first = splitPlotLook(firstSpec!, null);

    const secondSpec = assemblePortableSpec({
      data: rows,
      aes: { x: "x", y: "y", color: "cls" },
      layers: [{ geom: "point" }],
      plotLayers: [
        { kind: "theme", value: "dark" },
        { kind: "labs", value: { title: "Second", x: "Horizontal", color: "Group B" } },
        { kind: "guides", value: { color: { type: "legend", position: "bottom" } } },
      ],
      drawn: firstSpec,
    });
    expect(secondSpec).not.toBeNull();
    const second = splitPlotLook(secondSpec!, first.plot);

    expect(second.plot).toBe(first.plot);
    expect(second.look).toEqual({
      labs: { title: "Second", x: "Horizontal", color: "Group B" },
      theme: "dark",
      guides: { color: { type: "legend", position: "bottom" } },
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
