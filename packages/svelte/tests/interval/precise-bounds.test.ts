import { describe, expect, it } from "vitest";

import { semanticAxisFromBounds } from "../../src/lib/interval/precise-bounds.js";
import {
  consumeIntervalKeys,
  recomputePanelIntervalProjection,
} from "../../src/lib/interval/consumption.js";

describe("semanticAxisFromBounds", () => {
  it("round-trips typed band categories through cross-panel selection", () => {
    const numericAxis = semanticAxisFromBounds("band", "identity", [1, 1]);
    const candidates = [
      { panelId: "north", xValue: 1, keys: ["number"] },
      { panelId: "north", xValue: "1", keys: ["string"] },
      { panelId: "south", xValue: 1, keys: ["south-number"] },
      { panelId: "south", xValue: "1", keys: ["south-string"] },
    ];

    expect(
      recomputePanelIntervalProjection({
        panelId: "north",
        domains: { x: numericAxis },
        candidates,
      }).keys,
    ).toEqual(["number"]);
    expect(
      consumeIntervalKeys({
        records: [
          {
            panelId: "north",
            preset: "cross-panel",
            domains: { x: numericAxis },
            keys: ["number"],
          },
        ],
        panels: [{ id: "north" }, { id: "south" }],
        candidates,
      }),
    ).toEqual(["number", "south-number"]);
  });

  it("converts applied values into controller semantic axis domains", () => {
    expect(semanticAxisFromBounds("linear", "log10", [100, 1])).toEqual({
      kind: "linear",
      transform: "log10",
      domain: [1, 100],
    });
    expect(semanticAxisFromBounds("linear", "sqrt", [100, 1])).toEqual({
      kind: "linear",
      transform: "sqrt",
      domain: [1, 100],
    });
    expect(semanticAxisFromBounds("band", "identity", ["south", "north"])).toEqual({
      kind: "band",
      values: ["south", "north"],
    });
    expect(semanticAxisFromBounds("band", "identity", [1, "1"])).toEqual({
      kind: "band",
      values: ["@n:1", "1"],
    });
  });
});
