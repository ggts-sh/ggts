import { describe, expect, it } from "bun:test";

import {
  COMPOSITION_DIAGNOSTIC_CATALOG,
  collectCompositionDiagnostics,
  compositionAdvisoryDedupKey,
  isCompositionDiagnostic,
  isDuplicateMergeKeyDiagnostic,
  isDuplicatePlotLayerDiagnostic,
  isDuplicateScaleChannelDiagnostic,
} from "../src/composition-diagnostics.js";
import { type PlotLayerLike } from "../src/index.js";

describe("collectCompositionDiagnostics", () => {
  it("emits scale, merge-key, and replace advisories in deterministic family order", () => {
    const layers: PlotLayerLike[] = [
      { kind: "mark", descriptor: { geom: "point" } },
      { kind: "legendFocus", value: null },
      { kind: "theme", value: "minimal" },
      { kind: "theme", value: "dark" },
      { kind: "coord", value: "flip" },
      { kind: "coord", value: { type: "cartesian" } },
      { kind: "legend", value: { order: "sorted" } },
      { kind: "legend", value: { order: "stable-domain" } },
      { kind: "labs", value: { title: "A", x: "X" } },
      { kind: "labs", value: { title: "B", y: "Y" } },
      { kind: "scale", value: { color: { type: "ordinal" } } },
      { kind: "scale", value: { color: { type: "sequential" } } },
    ];

    const diagnostics = collectCompositionDiagnostics(layers);
    expect(diagnostics.map((d) => compositionAdvisoryDedupKey(d))).toEqual([
      "DUPLICATE_SCALE_CHANNEL:color",
      "DUPLICATE_MERGE_KEY:labs:title",
      "DUPLICATE_MERGE_KEY:legend:order",
      "DUPLICATE_PLOT_LAYER:coord",
      "DUPLICATE_PLOT_LAYER:theme",
    ]);

    expect(diagnostics.every((d) => isCompositionDiagnostic(d))).toBe(true);
    expect(isDuplicateScaleChannelDiagnostic(diagnostics[0]!)).toBe(true);
    expect(isDuplicateMergeKeyDiagnostic(diagnostics[1]!)).toBe(true);
    expect(isDuplicatePlotLayerDiagnostic(diagnostics[3]!)).toBe(true);
    expect(Object.keys(COMPOSITION_DIAGNOSTIC_CATALOG).toSorted()).toEqual([
      "DUPLICATE_MERGE_KEY",
      "DUPLICATE_PLOT_LAYER",
      "DUPLICATE_SCALE_CHANNEL",
    ]);
  });

  it("emits nothing when sibling layers touch disjoint keys or appear once", () => {
    const diagnostics = collectCompositionDiagnostics([
      { kind: "scale", value: { x: { type: "linear" } } },
      { kind: "scale", value: { y: { type: "log" } } },
      { kind: "labs", value: { title: "T" } },
      { kind: "labs", value: { subtitle: "S" } },
      { kind: "theme", value: "dark" },
    ]);
    expect(diagnostics).toEqual([]);
  });
});
