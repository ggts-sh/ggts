import { describe, expect, it } from "bun:test";
import { fromAny } from "@total-typescript/shoehorn";

import { foldPlotLayer, type AssembleDraft } from "../src/fold.js";
import { isHostPlotLayer } from "../src/types.js";
import { type PlotLayerLike } from "../src/index.js";

function baseDraft(): AssembleDraft {
  return { layers: [{ geom: "point" }] };
}

describe("foldPlotLayer", () => {
  it("applies REPLACE families (theme, coord, facet) with last-write-wins", () => {
    let draft = baseDraft();
    draft = foldPlotLayer(draft, { kind: "theme", value: "minimal" });
    draft = foldPlotLayer(draft, { kind: "theme", value: "dark" });
    draft = foldPlotLayer(draft, { kind: "coord", value: "flip" });
    draft = foldPlotLayer(draft, { kind: "facet", value: { wrap: { field: "species" } } });

    expect(draft.theme).toBe("dark");
    expect(draft.coord).toBe("flip");
    expect(draft.facet).toEqual({ wrap: { field: "species" } });
  });

  it("shallow-merges MERGE families (scale, labs, guides, legend) preserving distinct keys", () => {
    let draft = baseDraft();
    draft = foldPlotLayer(draft, { kind: "scale", value: { x: { type: "linear" } } });
    draft = foldPlotLayer(draft, { kind: "scale", value: { y: { type: "log" } } });
    draft = foldPlotLayer(draft, { kind: "labs", value: { title: "Title", x: "Old X" } });
    draft = foldPlotLayer(draft, { kind: "labs", value: { x: "New X", y: "Y" } });
    draft = foldPlotLayer(draft, { kind: "guides", value: { color: { type: "none" } } });
    draft = foldPlotLayer(draft, {
      kind: "guides",
      value: { shape: { type: "legend", title: "Shape" } },
    });
    draft = foldPlotLayer(draft, { kind: "legend", value: { order: "sorted" } });
    draft = foldPlotLayer(draft, { kind: "legend", value: { order: "stable-domain" } });

    expect(draft.scales).toEqual({ x: { type: "linear" }, y: { type: "log" } });
    expect(draft.labs).toEqual({ title: "Title", x: "New X", y: "Y" });
    expect(draft.guides).toEqual({
      color: { type: "none" },
      shape: { type: "legend", title: "Shape" },
    });
    expect(draft.legend).toEqual({ order: "stable-domain" });
  });

  it("ignores mark and host-only legendFocus/legendFilter layers", () => {
    const start = foldPlotLayer(baseDraft(), { kind: "theme", value: "bw" });
    expect(foldPlotLayer(start, { kind: "mark", descriptor: { geom: "line" } })).toBe(start);
    expect(foldPlotLayer(start, { kind: "legendFocus", value: null })).toBe(start);
    expect(foldPlotLayer(start, { kind: "legendFilter", value: null })).toBe(start);
    expect(isHostPlotLayer({ kind: "legendFocus" })).toBe(true);
    expect(isHostPlotLayer({ kind: "legendFilter" })).toBe(true);
    expect(isHostPlotLayer({ kind: "scale" })).toBe(false);
  });

  it("throws TypeError on unknown runtime plot layer kinds", () => {
    const badLayer: PlotLayerLike = fromAny({ kind: "unknown", value: {} });
    expect(() => foldPlotLayer(baseDraft(), badLayer)).toThrow(TypeError);
  });
});
