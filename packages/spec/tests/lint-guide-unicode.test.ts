/**
 * Guide legend label lint rule: `unicode-shape-in-legend-label`.
 * Seam: `lintSpec()` and `validate(spec, { lint: true })`.
 */
import { describe, expect, it } from "bun:test";

import {
  aes,
  gg,
  guideLegend,
  guideNone,
  scaleColorDiscrete,
  scaleColorManual,
} from "../src/index.ts";
import { LINT_CATALOG, lintSpec, type SpecAdvisory } from "../src/lint.ts";
import { validate } from "../src/validate.ts";

const UNICODE_CODE = "unicode-shape-in-legend-label";

const advisoriesByCode = (spec: unknown, code: SpecAdvisory["code"]) =>
  lintSpec(spec).filter((advisory) => advisory.code === code);

const expectValidAndLint = (spec: unknown, code: SpecAdvisory["code"]) => {
  const result = validate(spec, { lint: true });
  expect(result.ok).toBe(true);
  return (result.advisories ?? []).filter((advisory) => advisory.code === code);
};

describe("unicode-shape-in-legend-label", () => {
  it("registers catalog metadata", () => {
    const entry = LINT_CATALOG[UNICODE_CODE];
    expect(entry.needs).toBe("spec");
    expect(entry.summary.length).toBeGreaterThan(0);
    expect(entry.rationale.length).toBeGreaterThan(0);
  });

  it("flags Unicode geometric shapes in discrete color category data", () => {
    const spec = gg(
      [
        { x: 1, y: 2, series: "● Control" },
        { x: 2, y: 4, series: "▲ Treatment" },
        { x: 3, y: 5, series: "■ Placebo" },
        { x: 4, y: 3, series: "◆ Reference" },
      ],
      aes({ x: "x", y: "y", color: "series" }),
    )
      .geomPoint()
      .labs({ title: "Series", x: "X", y: "Y" })
      .spec();

    const hits = expectValidAndLint(spec, UNICODE_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.path).toBe("/layers/0/aes/color");
    expect(hits[0]!.message).toContain("● Control");
    expect(hits[0]!.suggestion?.description).toMatch(/shape|linetype|plain/i);
  });

  it("flags line-style prose tags like (solid), (dashed), and (dotted) in legend labels", () => {
    const spec = gg(
      [
        { x: 1, y: 2, series: "Observed (solid)" },
        { x: 2, y: 4, series: "Forecast (dashed)" },
        { x: 3, y: 3, series: "Target (dotted)" },
      ],
      aes({ x: "x", y: "y", color: "series" }),
    )
      .geomLine()
      .labs({ title: "Forecast", x: "X", y: "Y" })
      .spec();

    const hits = expectValidAndLint(spec, UNICODE_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toContain("Observed (solid)");
  });

  it("flags Unicode shapes in scale domain, layer-local data, scaled constants, and defensive scale labels", () => {
    const fromDomain = {
      data: { name: "groups" },
      aes: { x: { field: "x" }, y: { field: "y" }, fill: { field: "group" } },
      layers: [{ geom: "col" }],
      scales: { fill: { type: "ordinal", domain: ["★ Primary", "☆ Secondary"] } },
      labs: { title: "Domain shapes", x: "X", y: "Y" },
    };
    const domainHits = expectValidAndLint(fromDomain, UNICODE_CODE);
    expect(domainHits).toHaveLength(1);
    expect(domainHits[0]!.path).toBe("/scales/fill/domain");

    const fromLayerData = {
      data: { values: [{ x: 1, y: 2 }] },
      layers: [
        { geom: "line", aes: { x: { field: "x" }, y: { field: "y" } } },
        {
          geom: "point",
          data: {
            values: [
              { x: 1, y: 2, grp: "○ Baseline" },
              { x: 2, y: 3, grp: "□ Revised" },
            ],
          },
          aes: { x: { field: "x" }, y: { field: "y" }, shape: { field: "grp" } },
        },
      ],
      labs: { title: "Layer data", x: "X", y: "Y" },
    };
    const layerHits = expectValidAndLint(fromLayerData, UNICODE_CODE);
    expect(layerHits).toHaveLength(1);
    expect(layerHits[0]!.path).toBe("/layers/1/aes/shape");

    const fromScaledConstant = {
      data: { values: [{ x: 1, y: 2 }] },
      layers: [
        {
          geom: "line",
          aes: {
            x: { field: "x" },
            y: { field: "y" },
            color: { value: "Model A (dashed)", scale: true },
          },
        },
      ],
      labs: { title: "Scaled constant", x: "X", y: "Y" },
    };
    const constHits = expectValidAndLint(fromScaledConstant, UNICODE_CODE);
    expect(constHits).toHaveLength(1);
    expect(constHits[0]!.path).toBe("/layers/0/aes/color");

    // Direct lintSpec() also inspects defensive scale labels overrides if present on raw specs.
    const rawScaleLabels = {
      aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "group" } },
      layers: [{ geom: "point" }],
      scales: { color: { type: "ordinal", labels: ["● Alpha", "■ Beta"] } },
      labs: { title: "Scale labels", x: "X", y: "Y" },
    };
    const labelHits = advisoriesByCode(rawScaleLabels, UNICODE_CODE);
    expect(labelHits).toHaveLength(1);
    expect(labelHits[0]!.path).toBe("/scales/color/labels");
  });

  it("stays silent on ordinary text, suppressed/hidden guides, pinned clean domains, runtime layers, and continuous scales", () => {
    const ordinary = gg(
      [
        { x: 1, y: 2, series: "Solid wood" },
        { x: 2, y: 4, series: "Dashed hope" },
        { x: 3, y: 3, series: "Model A (v2)" },
      ],
      aes({ x: "x", y: "y", color: "series" }),
    )
      .geomPoint()
      .labs({ title: "Ordinary", x: "X", y: "Y" })
      .spec();
    expect(expectValidAndLint(ordinary, UNICODE_CODE)).toEqual([]);

    const suppressed = gg(
      [
        { x: 1, y: 2, series: "● Control" },
        { x: 2, y: 4, series: "▲ Treatment" },
      ],
      aes({ x: "x", y: "y", color: "series" }),
    )
      .geomPoint()
      .guides({ color: guideNone() })
      .labs({ title: "Suppressed", x: "X", y: "Y" })
      .spec();
    expect(expectValidAndLint(suppressed, UNICODE_CODE)).toEqual([]);

    const xOnly = gg(
      [
        { rating: "★", y: 2 },
        { rating: "★★", y: 4 },
      ],
      aes({ x: "rating", y: "y" }),
    )
      .geomCol()
      .labs({ title: "Axis stars", x: "Rating", y: "Count" })
      .spec();
    expect(expectValidAndLint(xOnly, UNICODE_CODE)).toEqual([]);

    const continuous = {
      data: {
        values: [
          { x: 1, y: 2, z: 10 },
          { x: 2, y: 4, z: 20 },
        ],
      },
      aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "z" } },
      layers: [{ geom: "point" }],
      scales: { color: { type: "sequential", labels: ".1f" } },
      labs: { title: "Continuous", x: "X", y: "Y" },
    };
    expect(expectValidAndLint(continuous, UNICODE_CODE)).toEqual([]);

    // Pinned clean domain excludes out-of-domain rows from the rendered legend.
    const pinnedCleanDomain = gg(
      [
        { x: 1, y: 2, series: "Control" },
        { x: 2, y: 4, series: "Treatment" },
        { x: 3, y: 5, series: "● Excluded" },
      ],
      aes({ x: "x", y: "y", color: "series" }),
    )
      .geomPoint()
      .scales(scaleColorDiscrete({ domain: ["Control", "Treatment"] }))
      .labs({ title: "Pinned clean domain", x: "X", y: "Y" })
      .spec();
    expect(expectValidAndLint(pinnedCleanDomain, UNICODE_CODE)).toEqual([]);

    // Single-entry manual scale without explicit domain suppresses its legend in core.
    const singleManual = gg(
      [{ x: 1, y: 2, series: "● OnlyOne" }],
      aes({ x: "x", y: "y", color: "series" }),
    )
      .geomPoint()
      .scales(scaleColorManual({ values: ["#1f77b4"] }))
      .labs({ title: "Single manual", x: "X", y: "Y" })
      .spec();
    expect(expectValidAndLint(singleManual, UNICODE_CODE)).toEqual([]);

    // Identity scale with force: true and invalid non-color values renders no legend entries.
    const invalidIdentity = {
      data: { values: [{ x: 1, y: 2, series: "● Control" }] },
      aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "series" } },
      layers: [{ geom: "point" }],
      scales: { color: { type: "identity", guide: { type: "legend", force: true } } },
      labs: { title: "Invalid identity", x: "X", y: "Y" },
    };
    expect(expectValidAndLint(invalidIdentity, UNICODE_CODE)).toEqual([]);

    // Layer with unresolved runtime dataset must not fall back to plot-level inline data.
    const runtimeLayer = {
      data: { values: [{ x: 1, y: 2, series: "● PlotOnly" }] },
      layers: [
        { geom: "line", aes: { x: { field: "x" }, y: { field: "y" } } },
        {
          geom: "point",
          data: { name: "cleanExternal" },
          aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "series" } },
        },
      ],
      labs: { title: "Runtime layer", x: "X", y: "Y" },
    };
    expect(expectValidAndLint(runtimeLayer, UNICODE_CODE)).toEqual([]);

    // Deduplicates shared inline field mapped to both color and shape.
    const dual = gg(
      [
        { x: 1, y: 2, series: "● Control" },
        { x: 2, y: 4, series: "▲ Treatment" },
      ],
      aes({ x: "x", y: "y", color: "series", shape: "series" }),
    )
      .geomPoint()
      .guides({ color: guideLegend({ title: "Series" }) })
      .labs({ title: "Dual", x: "X", y: "Y" })
      .spec();
    expect(expectValidAndLint(dual, UNICODE_CODE)).toHaveLength(1);
  });
});
