/** Unit tests for plot-level key resolution. */
import { describe, expect, it } from "vitest";

import { resolveSemanticKeysForPlot } from "../../src/lib/runtime/semantic-keys-resolve.js";

describe("resolveSemanticKeysForPlot", () => {
  it("returns an empty bag when model is null", () => {
    const result = resolveSemanticKeysForPlot({
      model: null,
      layers: [],
      datumKey: "id",
      priorKeys: new Map(),
    });
    expect(result.keys.size).toBe(0);
    expect(result.diagnostics).toEqual([]);
  });

  it("adapts a plot model and records the key of each row", () => {
    const priorKeys = new Map<number, PropertyKey>();
    const candidates = [{ id: 0, rowIndex: 0, layerIndex: 0, lineage: 0 }];
    const result = resolveSemanticKeysForPlot({
      model: {
        candidates: {
          size: candidates.length,
          candidate: (id) => candidates[id] ?? null,
          lineagesOf: (ids) => ids.map((id) => candidates[id]?.lineage ?? 0),
        },
        lineage: { keys: (lineageId) => (lineageId === 0 ? [0] : []) },
        row: (rowIndex) => (rowIndex === 0 ? { id: "row-a" } : null),
      },
      layers: [{ geom: "point" }],
      datumKey: "id",
      priorKeys,
    });
    expect(result.keys.get(0)).toBe("row-a");
    expect(priorKeys.get(0)).toBe("row-a");
  });
});
