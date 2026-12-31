import { describe, expect, it } from "bun:test";
import { fromAny, fromPartial } from "@total-typescript/shoehorn";

import { assemblePortableSpec, type PlotLayerLike } from "../src/index.js";
import {
  hasPlotLegendFilterIntent,
  hasPlotLegendIntent,
  isFacetedPlotIntent,
  mappedChannelField,
  resolveInteractionScope,
  toLayerInput,
  type MarkLayerDescriptorLike,
} from "../src/assemble.js";

describe("toLayerInput", () => {
  it("reads live getters and wraps bare row arrays and column objects into DataRef", () => {
    let alpha = 0.5;
    const descriptor: MarkLayerDescriptorLike = {
      geom: "point",
      stat: "identity",
      position: "jitter",
      positionParams: { width: 0.2 },
      render: "svg",
      inspect: false,
      aes: { x: "x", y: "y" },
      data: [{ x: 1, y: 2 }],
      get params() {
        return { alpha };
      },
    };

    const first = toLayerInput(descriptor);
    expect(first).toEqual({
      geom: "point",
      stat: "identity",
      position: "jitter",
      positionParams: { width: 0.2 },
      render: "svg",
      inspect: false,
      aes: { x: "x", y: "y" },
      data: { values: [{ x: 1, y: 2 }] },
      params: { alpha: 0.5 },
    });

    alpha = 0.8;
    expect(toLayerInput(descriptor).params).toEqual({ alpha: 0.8 });

    const columnar = toLayerInput({
      geom: "line",
      data: { x: [1, 2], y: [3, 4] },
    });
    expect(columnar.data).toEqual({ columns: { x: [1, 2], y: [3, 4] } });

    const named = toLayerInput({
      geom: "bar",
      data: { name: "sales" },
    });
    expect(named.data).toEqual({ name: "sales" });
  });
});

describe("assemblePortableSpec", () => {
  it("returns null when no spec and no mark layers are provided, even with non-mark plotLayers", () => {
    expect(
      assemblePortableSpec({
        layers: [],
        plotLayers: [{ kind: "theme", value: "dark" }],
      }),
    ).toBeNull();
  });

  it("prefers explicit spec over props and child layers", () => {
    const assembled = assemblePortableSpec({
      spec: {
        data: { values: [{ x: 1, y: 2 }] },
        aes: { x: "x", y: "y" },
        layers: [{ geom: "point" }],
        theme: "minimal",
      },
      theme: "dark",
      layers: [{ geom: "bar" }],
      plotLayers: [{ kind: "theme", value: "classic" }],
    });

    expect(assembled).not.toBeNull();
    expect(assembled!.theme).toBe("minimal");
    expect(assembled!.layers.map((layer) => layer.geom)).toEqual(["point"]);
  });

  it("folds props first and non-mark plotLayers after so children override props", () => {
    const plotLayers: PlotLayerLike[] = [
      { kind: "theme", value: "dark" },
      { kind: "coord", value: "flip" },
      { kind: "labs", value: { subtitle: "Child subtitle", title: "Child title" } },
      { kind: "scale", value: { y: { type: "log" } } },
    ];

    const assembled = assemblePortableSpec({
      data: [{ x: 1, y: 10 }],
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" }],
      theme: "minimal",
      labs: { title: "Prop title", x: "X axis" },
      scales: { x: { type: "linear" }, y: { type: "linear" } },
      plotLayers,
    });

    expect(assembled).not.toBeNull();
    expect(assembled!.theme).toBe("dark");
    expect(assembled!.coord).toEqual({ type: "flip" });
    expect(assembled!.labs).toEqual({
      title: "Child title",
      subtitle: "Child subtitle",
      x: "X axis",
    });
    expect(assembled!.scales?.x?.type).toBe("linear");
    expect(assembled!.scales?.y).toEqual({ type: "linear", transform: "log10" });
  });

  it("isolates caller rows from post-assembly mutation and reuses equal drawn row copies", () => {
    const rows = [{ x: 1, y: 2 }];
    const first = assemblePortableSpec({
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point", data: { values: rows } }],
    });
    expect(first).not.toBeNull();

    // Mutating caller input after assembly must not leak into the assembled spec.
    rows[0]!.y = 99;
    expect(first!.data).toEqual({ values: [{ x: 1, y: 2 }] });
    // Shared source array across plot and layer data reuses one copied DataRef.
    expect(first!.layers[0]!.data).toBe(first!.data);

    // Equal fresh rows keep the drawn DataRef copy.
    const second = assemblePortableSpec({
      data: [{ x: 1, y: 2 }],
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" }],
      drawn: first,
    });
    expect(second).not.toBeNull();
    expect(second!.data).toBe(first!.data);
  });
});

describe("isFacetedPlotIntent & mappedChannelField", () => {
  it("detects facets from either plotLayers or assembled.facet", () => {
    expect(isFacetedPlotIntent({ assembled: null })).toBe(false);
    expect(
      isFacetedPlotIntent({
        plotLayers: [{ kind: "facet" }],
        assembled: null,
      }),
    ).toBe(true);
    expect(
      isFacetedPlotIntent({
        assembled: fromPartial({ facet: { wrap: { field: "g" } } }),
      }),
    ).toBe(true);
  });

  it("resolves positional channel fields from plot aes, layer aes, or falls back to channel name", () => {
    const fromPlot = assemblePortableSpec({
      data: [{ px: 1, py: 2 }],
      aes: { x: "px", y: "py" },
      layers: [{ geom: "point" }],
    });
    expect(mappedChannelField(fromPlot, "x")).toBe("px");
    expect(mappedChannelField(fromPlot, "y")).toBe("py");

    const fromLayer = assemblePortableSpec({
      data: [{ lx: 1 }],
      layers: [{ geom: "bar", aes: { x: "lx", y: { stat: "count" } } }],
    });
    expect(mappedChannelField(fromLayer, "x")).toBe("lx");
    expect(mappedChannelField(fromLayer, "y")).toBe("y");
    expect(mappedChannelField(null, "x")).toBe("x");
  });
});

describe("resolveInteractionScope", () => {
  it("infers uncontrolled scopes from datumKey and mapped channel fields", () => {
    const assembled = assemblePortableSpec({
      data: [{ date: 1, revenue: 2 }],
      aes: { x: "date", y: "revenue" },
      layers: [{ geom: "line" }],
    });
    const scope = resolveInteractionScope({
      interaction: undefined,
      datumKey: "id",
      assembled,
    });
    expect(scope).toEqual({ keys: "id", x: "date", y: "revenue" });
    expect(Object.isFrozen(scope)).toBe(true);
  });

  it("requires explicit interactionScope and zoom axis scopes when controlled (unless faceted)", () => {
    const controller = {};
    expect(() =>
      resolveInteractionScope({
        interaction: controller,
        assembled: null,
      }),
    ).toThrow(TypeError);

    expect(() =>
      resolveInteractionScope({
        interaction: controller,
        interactionScope: { keys: "k" },
        zoom: true,
        assembled: null,
      }),
    ).toThrow(/interactionScope\.x/);

    expect(() =>
      resolveInteractionScope({
        interaction: controller,
        interactionScope: { keys: "k", x: "x" },
        zoom: { mode: "y" },
        assembled: null,
      }),
    ).toThrow(/interactionScope\.y/);

    // Faceted plots suppress zoom so missing axis scopes do not throw.
    expect(
      resolveInteractionScope({
        interaction: controller,
        interactionScope: { keys: "k" },
        zoom: true,
        faceted: true,
        assembled: null,
      }),
    ).toEqual({ keys: "k" });

    expect(
      resolveInteractionScope({
        interaction: controller,
        interactionScope: { keys: "k", x: "date", y: "val", intervals: "brush" },
        zoom: true,
        assembled: null,
      }),
    ).toEqual({ keys: "k", x: "date", y: "val", intervals: "brush" });

    expect(
      resolveInteractionScope({
        interaction: controller,
        interactionScope: { keys: "k" },
        zoom: fromAny(null),
        assembled: null,
      }),
    ).toEqual({ keys: "k" });
  });
});

describe("hasPlotLegendIntent", () => {
  it("returns true for legendFocus prop or layer and false for legendFilter-only plots", () => {
    expect(hasPlotLegendIntent({})).toBe(false);
    expect(hasPlotLegendIntent({ legendFocus: false })).toBe(false);
    expect(hasPlotLegendIntent({ legendFocus: true })).toBe(true);
    expect(hasPlotLegendIntent({ legendFocus: { preview: false } })).toBe(true);
    expect(
      hasPlotLegendIntent({
        plotLayers: [{ kind: "legendFocus", value: null }],
      }),
    ).toBe(false);
    expect(
      hasPlotLegendIntent({
        plotLayers: [{ kind: "legendFocus", value: { channel: "color", input: true } }],
      }),
    ).toBe(true);
    expect(
      hasPlotLegendIntent({
        plotLayers: [{ kind: "legendFilter", value: { channel: "color", input: true } }],
      }),
    ).toBe(false);
  });
});

describe("hasPlotLegendFilterIntent", () => {
  it("returns true for legendFilter prop or active child layer and false otherwise", () => {
    expect(hasPlotLegendFilterIntent({})).toBe(false);
    expect(hasPlotLegendFilterIntent({ legendFilter: false })).toBe(false);
    expect(hasPlotLegendFilterIntent({ legendFilter: true })).toBe(true);
    expect(
      hasPlotLegendFilterIntent({
        plotLayers: [{ kind: "legendFilter", value: null }],
      }),
    ).toBe(false);
    expect(
      hasPlotLegendFilterIntent({
        plotLayers: [{ kind: "legendFilter", value: { channel: "color", input: false } }],
      }),
    ).toBe(false);
    expect(
      hasPlotLegendFilterIntent({
        plotLayers: [{ kind: "legendFilter", value: { channel: "color", input: true } }],
      }),
    ).toBe(true);
    expect(
      hasPlotLegendFilterIntent({
        plotLayers: [{ kind: "legendFocus", value: { channel: "color", input: true } }],
      }),
    ).toBe(false);
  });
});
