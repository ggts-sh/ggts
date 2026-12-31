/**
 * Guardrails when inspect axis guides fight bar/col geometry or value labels.
 *
 * Browser lane: these pure collectors feed plot-engine advisories. CI coverage
 * is browser-only (SSR vitest does not collect), so the suite lives here.
 */
import { describe, expect, it } from "vitest";

import {
  discreteColorFillDomainSizes,
  INTERACTION_DIAGNOSTIC_CATALOG,
  inspectAxisOnBarColDiagnostics,
  inspectAxisOnDistributionDiagnostics,
  inspectHighCardinalityDiagnostics,
  layerGeomsFromSpecLayers,
} from "../../src/lib/interaction/interaction.js";
import { HIGH_CARDINALITY_DISCRETE_THRESHOLD } from "../../../core/src/inspect-geom-advisories.js";

describe("inspectAxisOnBarColDiagnostics", () => {
  it("is empty when inspect is off or mode is auto/exact/y", () => {
    expect(inspectAxisOnBarColDiagnostics(null, ["col"])).toEqual([]);
    expect(inspectAxisOnBarColDiagnostics("auto", ["col", "bar"])).toEqual([]);
    expect(inspectAxisOnBarColDiagnostics("exact", ["col"])).toEqual([]);
    expect(inspectAxisOnBarColDiagnostics("y", ["bar"])).toEqual([]);
  });

  it("is empty when mode is x/xy but no bar/col layers exist", () => {
    expect(inspectAxisOnBarColDiagnostics("xy", ["point", "text"])).toEqual([]);
    expect(inspectAxisOnBarColDiagnostics("x", ["line", "area"])).toEqual([]);
  });

  it("advises when col is inspected with a vertical (x) guide", () => {
    const list = inspectAxisOnBarColDiagnostics("xy", ["col"]);
    expect(list).toEqual([
      expect.objectContaining({
        code: "INTERACTION_INSPECT_X_ON_COL",
        severity: "advisory",
        prop: "inspect.mode",
        actual: "xy",
      }),
    ]);
    expect(INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_INSPECT_X_ON_COL).toBeDefined();
  });

  it("advises when bar is inspected with a vertical (x) guide", () => {
    const list = inspectAxisOnBarColDiagnostics("x", ["bar"]);
    expect(list).toEqual([
      expect.objectContaining({
        code: "INTERACTION_INSPECT_X_ON_BAR",
        severity: "advisory",
        prop: "inspect.mode",
        actual: "x",
      }),
    ]);
  });

  it("warns when col value labels sit under the vertical guide (most egregious)", () => {
    const list = inspectAxisOnBarColDiagnostics("xy", ["col", "text"]);
    expect(list.map((d) => d.code)).toEqual(["INTERACTION_INSPECT_X_BISECTS_COL_LABELS"]);
    expect(list[0]).toMatchObject({
      severity: "warning",
      prop: "inspect.mode",
      actual: "xy",
    });
  });

  it("warns when bar value labels sit under the vertical guide", () => {
    const list = inspectAxisOnBarColDiagnostics("x", ["bar", "label"]);
    expect(list.map((d) => d.code)).toEqual(["INTERACTION_INSPECT_X_BISECTS_BAR_LABELS"]);
    expect(list[0]?.severity).toBe("warning");
  });

  it("prefers the labels warning over the plain bar/col advisory", () => {
    // Collector walks geoms in layer order and emits col then bar advisories.
    const list = inspectAxisOnBarColDiagnostics("xy", ["col", "bar", "text"]);
    expect(list.map((d) => d.code)).toEqual([
      "INTERACTION_INSPECT_X_BISECTS_COL_LABELS",
      "INTERACTION_INSPECT_X_BISECTS_BAR_LABELS",
    ]);
  });

  it("treats sf_text / sf_label as value-label geoms for the bisect warning", () => {
    expect(inspectAxisOnBarColDiagnostics("xy", ["col", "sf_text"]).map((d) => d.code)).toEqual([
      "INTERACTION_INSPECT_X_BISECTS_COL_LABELS",
    ]);
    expect(inspectAxisOnBarColDiagnostics("xy", ["bar", "sf_label"]).map((d) => d.code)).toEqual([
      "INTERACTION_INSPECT_X_BISECTS_BAR_LABELS",
    ]);
  });

  it("keeps each new catalog entry's code equal to its key", () => {
    for (const code of [
      "INTERACTION_INSPECT_X_ON_COL",
      "INTERACTION_INSPECT_X_ON_BAR",
      "INTERACTION_INSPECT_X_BISECTS_COL_LABELS",
      "INTERACTION_INSPECT_X_BISECTS_BAR_LABELS",
      "INTERACTION_INSPECT_HIGH_CARDINALITY_DISCRETE",
      "INTERACTION_INSPECT_AXIS_ON_VIOLIN",
      "INTERACTION_INSPECT_AXIS_ON_BOXPLOT",
      "INTERACTION_INSPECT_AXIS_ON_ERRORBAR",
      "INTERACTION_INSPECT_AXIS_ON_LINERANGE",
      "INTERACTION_INSPECT_AXIS_ON_POINTRANGE",
      "INTERACTION_INSPECT_AXIS_ON_CROSSBAR",
    ] as const) {
      expect(INTERACTION_DIAGNOSTIC_CATALOG[code].code).toBe(code);
    }
  });

  // #1409 — x/xy still fire under coord_flip (band guide remains); y stays silent.
  describe("coord_flip (#1409)", () => {
    it("still advises for mode x/xy (band-axis guide still fights the mark)", () => {
      expect(inspectAxisOnBarColDiagnostics("x", ["col"]).map((d) => d.code)).toEqual([
        "INTERACTION_INSPECT_X_ON_COL",
      ]);
      expect(inspectAxisOnBarColDiagnostics("xy", ["bar"]).map((d) => d.code)).toEqual([
        "INTERACTION_INSPECT_X_ON_BAR",
      ]);
    });

    it("stays silent for mode y", () => {
      expect(inspectAxisOnBarColDiagnostics("y", ["col", "bar"])).toEqual([]);
    });

    it("catalog messages mention coord_flip", () => {
      for (const code of [
        "INTERACTION_INSPECT_X_ON_COL",
        "INTERACTION_INSPECT_X_ON_BAR",
        "INTERACTION_INSPECT_X_BISECTS_COL_LABELS",
        "INTERACTION_INSPECT_X_BISECTS_BAR_LABELS",
      ] as const) {
        expect(INTERACTION_DIAGNOSTIC_CATALOG[code].message.toLowerCase()).toContain("coord_flip");
      }
    });
  });
});

describe("inspectAxisOnDistributionDiagnostics (#1528)", () => {
  // Full matrix lives in packages/core/tests/inspect-geom-advisories.test.ts.
  // Host re-export smoke: always-band geoms fire; interval geoms need discreteBandAxis.
  it("re-exports always-band advisories and gates interval geoms on discreteBandAxis", () => {
    expect(inspectAxisOnDistributionDiagnostics("x", ["violin"]).map((d) => d.code)).toEqual([
      "INTERACTION_INSPECT_AXIS_ON_VIOLIN",
    ]);
    expect(inspectAxisOnDistributionDiagnostics("x", ["errorbar"])).toEqual([]);
    expect(
      inspectAxisOnDistributionDiagnostics("x", ["errorbar"], { discreteBandAxis: true }).map(
        (d) => d.code,
      ),
    ).toEqual(["INTERACTION_INSPECT_AXIS_ON_ERRORBAR"]);
  });

  it("covers the concrete gallery bad case: violin + categorical x + mode x", () => {
    const list = inspectAxisOnDistributionDiagnostics("x", ["violin"]);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      code: "INTERACTION_INSPECT_AXIS_ON_VIOLIN",
      severity: "advisory",
      prop: "inspect.mode",
      actual: "x",
    });
    expect(list[0]?.suggestions.some((s) => s.includes("exact"))).toBe(true);
  });
});

describe("inspectHighCardinalityDiagnostics (#1274)", () => {
  it("is empty when inspect is off or domains are small", () => {
    expect(
      inspectHighCardinalityDiagnostics({
        inspectEnabled: false,
        domainSizes: [{ channel: "fill", size: 100 }],
      }),
    ).toEqual([]);
    expect(
      inspectHighCardinalityDiagnostics({
        inspectEnabled: true,
        domainSizes: [{ channel: "color", size: HIGH_CARDINALITY_DISCRETE_THRESHOLD - 1 }],
      }),
    ).toEqual([]);
  });

  it("advises per discrete channel at or above the threshold", () => {
    const list = inspectHighCardinalityDiagnostics({
      inspectEnabled: true,
      domainSizes: [
        { channel: "fill", size: HIGH_CARDINALITY_DISCRETE_THRESHOLD },
        { channel: "color", size: HIGH_CARDINALITY_DISCRETE_THRESHOLD + 4 },
      ],
    });
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({
      code: "INTERACTION_INSPECT_HIGH_CARDINALITY_DISCRETE",
      severity: "advisory",
      prop: "fill",
      actual: HIGH_CARDINALITY_DISCRETE_THRESHOLD,
    });
    expect(list[1]).toMatchObject({
      code: "INTERACTION_INSPECT_HIGH_CARDINALITY_DISCRETE",
      prop: "color",
      actual: HIGH_CARDINALITY_DISCRETE_THRESHOLD + 4,
    });
  });

  it("reads only ordinal color/fill domain lengths", () => {
    expect(
      discreteColorFillDomainSizes({
        color: { kind: "ordinal", scale: { domain: ["a", "b", "c"] } },
        fill: { kind: "sequential", scale: { domain: [0, 1] } },
      }),
    ).toEqual([{ channel: "color", size: 3 }]);
    expect(
      discreteColorFillDomainSizes({
        color: null,
        fill: { kind: "ordinal", scale: { domain: Array.from({ length: 20 }, (_, i) => i) } },
      }),
    ).toEqual([{ channel: "fill", size: 20 }]);
  });
});

describe("layerGeomsFromSpecLayers", () => {
  it("returns an empty list for non-arrays and empty layers", () => {
    // void 0 — oxlint unicorn/no-useless-undefined rejects an undefined literal arg.
    const missing: unknown = void 0;
    expect(layerGeomsFromSpecLayers(missing)).toEqual([]);
    expect(layerGeomsFromSpecLayers(null)).toEqual([]);
    expect(layerGeomsFromSpecLayers("col")).toEqual([]);
    expect(layerGeomsFromSpecLayers({})).toEqual([]);
    expect(layerGeomsFromSpecLayers([])).toEqual([]);
  });

  it("collects non-empty geom strings and skips junk entries", () => {
    expect(
      layerGeomsFromSpecLayers([
        { geom: "col" },
        null,
        "skip",
        { geom: "" },
        { geom: 12 },
        ["not-object"],
        { geom: "text" },
        { noGeom: true },
      ]),
    ).toEqual(["col", "text"]);
  });
});
