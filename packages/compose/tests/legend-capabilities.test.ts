import { describe, expect, it } from "bun:test";
import { fromAny } from "@total-typescript/shoehorn";

import {
  filterEntriesByChannels,
  isLegendFilterPropEnabled,
  isLegendFocusPropEnabled,
  resolveLegendCapabilities,
  resolveLegendFilterCapability,
  resolveLegendFocusCapability,
} from "../src/legend-capabilities.js";
import type { LegendFilterLayerValue, LegendFocusLayerValue, PlotLayerLike } from "../src/index.js";

function focusLayer(value: LegendFocusLayerValue): PlotLayerLike {
  return { kind: "legendFocus", value };
}

function filterLayer(value: LegendFilterLayerValue): PlotLayerLike {
  return { kind: "legendFilter", value };
}

describe("resolveLegendFocusCapability", () => {
  it("is off when neither plot prop nor children request focus", () => {
    expect(resolveLegendFocusCapability({ plotProp: undefined, layers: [] })).toEqual({
      requested: false,
      configInput: false,
      channels: new Set(),
    });
  });

  it("uses plot prop alone as all-channel enablement and passes the raw reference through", () => {
    const prop = { preview: false } as const;
    const resolved = resolveLegendFocusCapability({ plotProp: prop, layers: [] });
    expect(resolved.requested).toBe(prop);
    expect(resolved.configInput).toBe(prop);
    expect(resolved.channels).toBe("all");
  });

  it("collects channels from legendFocus layers and skips unrelated or null layers", () => {
    const resolved = resolveLegendFocusCapability({
      plotProp: undefined,
      layers: [
        { kind: "guides", value: { color: { type: "legend" } } },
        focusLayer({ channel: "color", input: true }),
        focusLayer({ channel: "shape", input: { preview: false } }),
        focusLayer(null),
      ],
    });
    expect(resolved.requested).toEqual({ preview: false });
    expect(resolved.configInput).toEqual({ preview: false });
    expect(resolved.channels).toEqual(new Set(["color", "shape"]));
  });

  it("prefers child channels when both prop and children are set", () => {
    const resolved = resolveLegendFocusCapability({
      plotProp: true,
      layers: [focusLayer({ channel: "fill", input: true })],
    });
    expect(resolved.channels).toEqual(new Set(["fill"]));
    expect(resolved.configInput).toBe(true);
  });

  it("any explicit preview false wins across prop and children", () => {
    expect(
      resolveLegendFocusCapability({
        plotProp: true,
        layers: [focusLayer({ channel: "color", input: { preview: false } })],
      }).configInput,
    ).toEqual({ preview: false });
    expect(
      resolveLegendFocusCapability({
        plotProp: { preview: false },
        layers: [focusLayer({ channel: "color", input: true })],
      }).configInput,
    ).toEqual({ preview: false });
  });
});

describe("resolveLegendFilterCapability", () => {
  it("is off when neither plot prop nor children request filter", () => {
    expect(resolveLegendFilterCapability({ plotProp: undefined, layers: [] })).toEqual({
      requested: false,
      configInput: false,
      channels: new Set(),
    });
  });

  it("uses plot prop alone as all-channel enablement", () => {
    const prop = { mode: "include", multiple: false } as const;
    const resolved = resolveLegendFilterCapability({ plotProp: prop, layers: [] });
    expect(resolved.requested).toBe(prop);
    expect(resolved.configInput).toBe(prop);
    expect(resolved.channels).toBe("all");
  });

  it("merges mode and multiple plot-wide with last explicit winning in registry order", () => {
    const resolved = resolveLegendFilterCapability({
      plotProp: { mode: "exclude", multiple: false },
      layers: [
        { kind: "guides", value: { color: { type: "legend" } } },
        filterLayer({ channel: "color", input: { mode: "include" } }),
        filterLayer({ channel: "fill", input: { multiple: true } }),
        filterLayer(null),
      ],
    });
    expect(resolved.requested).toEqual({ mode: "include", multiple: true });
    expect(resolved.configInput).toEqual({ mode: "include", multiple: true });
    expect(resolved.channels).toEqual(new Set(["color", "fill"]));
  });

  it("keeps plot options when children only pass boolean true", () => {
    const resolved = resolveLegendFilterCapability({
      plotProp: { mode: "include", multiple: false },
      layers: [filterLayer({ channel: "color", input: true })],
    });
    expect(resolved.configInput).toEqual({ mode: "include", multiple: false });
  });

  it("throws TypeError on invalid runtime filter mode in plot prop or child layer", () => {
    const invalidMode = "toggle" as unknown as "include" | "exclude";
    expect(() =>
      resolveLegendFilterCapability({
        plotProp: { mode: invalidMode },
        layers: [],
      }),
    ).toThrow(TypeError);
    expect(() =>
      resolveLegendFilterCapability({
        plotProp: undefined,
        layers: [filterLayer({ channel: "color", input: { mode: invalidMode } })],
      }),
    ).toThrow(TypeError);
  });

  it("treats null plotProp and child input as disabled without throwing", () => {
    expect(resolveLegendFocusCapability({ plotProp: fromAny(null), layers: [] })).toEqual({
      requested: false,
      configInput: false,
      channels: new Set(),
    });
    expect(
      resolveLegendFocusCapability({
        plotProp: fromAny(null),
        layers: [focusLayer({ channel: "color", input: fromAny(null) })],
      }),
    ).toEqual({
      requested: false,
      configInput: false,
      channels: new Set(),
    });
    expect(resolveLegendFilterCapability({ plotProp: fromAny(null), layers: [] })).toEqual({
      requested: false,
      configInput: false,
      channels: new Set(),
    });
    expect(
      resolveLegendFilterCapability({
        plotProp: fromAny(null),
        layers: [filterLayer({ channel: "color", input: fromAny(null) })],
      }),
    ).toEqual({
      requested: false,
      configInput: false,
      channels: new Set(),
    });
  });
});

describe("resolveLegendCapabilities", () => {
  it("resolves focus and filter capabilities together over registered layers", () => {
    const resolved = resolveLegendCapabilities({
      focusProp: true,
      filterProp: { mode: "exclude", multiple: true },
      layers: [
        focusLayer({ channel: "color", input: { preview: false } }),
        filterLayer({ channel: "fill", input: { mode: "include", multiple: false } }),
      ],
    });
    expect(resolved.focus).toEqual({
      requested: { preview: false },
      configInput: { preview: false },
      channels: new Set(["color"]),
    });
    expect(resolved.filter).toEqual({
      requested: { mode: "include", multiple: false },
      configInput: { mode: "include", multiple: false },
      channels: new Set(["fill"]),
    });
  });

  it("supports live getters on layer objects", () => {
    let mode: "include" | "exclude" = "exclude";
    const layers: readonly PlotLayerLike[] = [
      {
        kind: "legendFilter",
        get value(): LegendFilterLayerValue {
          return { channel: "color", input: { mode } };
        },
      },
    ];
    expect(resolveLegendCapabilities({ layers }).filter.configInput).toEqual({ mode: "exclude" });
    mode = "include";
    expect(resolveLegendCapabilities({ layers }).filter.configInput).toEqual({ mode: "include" });
  });
});

describe("filterEntriesByChannels", () => {
  const entries = [
    { legend: { scale: "color" }, name: "plain" },
    { legend: { scale: "color", aesthetics: ["color", "shape"] }, name: "merged" },
  ];

  it("keeps all on 'all', drops all on empty, and matches merged aesthetics", () => {
    expect(filterEntriesByChannels(entries, "all")).toHaveLength(2);
    expect(filterEntriesByChannels(entries, new Set())).toEqual([]);
    expect(filterEntriesByChannels(entries, new Set(["shape"])).map((entry) => entry.name)).toEqual(
      ["merged"],
    );
  });
});

describe("legend prop enabled predicates", () => {
  it("treats true and options objects as enabled and false/undefined as disabled", () => {
    expect(isLegendFocusPropEnabled(true)).toBe(true);
    expect(isLegendFocusPropEnabled({ preview: false })).toBe(true);
    expect(isLegendFocusPropEnabled(false)).toBe(false);
    // oxlint-disable-next-line unicorn/no-useless-undefined
    expect(isLegendFocusPropEnabled(undefined)).toBe(false);

    expect(isLegendFilterPropEnabled(true)).toBe(true);
    expect(isLegendFilterPropEnabled({ mode: "include" })).toBe(true);
    expect(isLegendFilterPropEnabled(false)).toBe(false);
    // oxlint-disable-next-line unicorn/no-useless-undefined
    expect(isLegendFilterPropEnabled(undefined)).toBe(false);
  });
});
