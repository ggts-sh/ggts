/**
 * Unmerged parallel discrete guide lint rule: `unmerged-parallel-guides`.
 * Seam: `lintSpec()` and `validate(spec, { lint: true })`.
 */
import { describe, expect, it, spyOn } from "bun:test";

import {
  aes,
  gg,
  guideLegend,
  guideNone,
  scaleColorDiscrete,
  scaleShapeDiscrete,
  scaleShapeManual,
} from "../src/index.ts";
import { collectUnmergedParallelGuideAdvisories } from "../src/lint-guide-parallel.ts";
import { LINT_CATALOG, lintSpec, type SpecAdvisory } from "../src/lint.ts";
import { DEFAULT_VALIDATE_LIMITS, resolveLayerFieldEvidence } from "../src/validate-data.ts";
import { validate } from "../src/validate.ts";

const UNMERGED_CODE = "unmerged-parallel-guides";

const expectValidAndLint = (spec: unknown, code: SpecAdvisory["code"]) => {
  const result = validate(spec, { lint: true });
  expect(result.ok).toBe(true);
  return (result.advisories ?? []).filter((advisory) => advisory.code === code);
};

describe("unmerged-parallel-guides", () => {
  const cohortRows = [
    { x: 1, y: 2, cohort: "Control", other: "A" },
    { x: 2, y: 4, cohort: "Treatment", other: "B" },
  ];

  it("registers catalog metadata", () => {
    const entry = LINT_CATALOG[UNMERGED_CODE];
    expect(entry.needs).toBe("spec");
    expect(entry.summary.length).toBeGreaterThan(0);
    expect(entry.rationale.length).toBeGreaterThan(0);
  });

  it("reads no column unless a paint and a style channel map the same field", () => {
    const reads = (mapping: Parameters<typeof aes>[0]) => {
      const spec = gg(cohortRows, aes(mapping)).geomPoint().spec();
      const evidence = resolveLayerFieldEvidence({ ...spec }, {}, DEFAULT_VALIDATE_LIMITS);
      if (evidence.status !== "ok") throw new Error(evidence.status);
      let count = 0;
      const cohort = evidence.plot!.get("cohort")!;
      const { values } = cohort;
      Object.defineProperty(cohort, "values", {
        get: () => {
          count++;
          return values;
        },
      });
      collectUnmergedParallelGuideAdvisories({ ...spec }, evidence.layers, evidence.plot);
      return count;
    };
    expect(reads({ x: "x", y: "y", color: "cohort" })).toBe(0);
    expect(reads({ x: "x", y: "y", shape: "cohort" })).toBe(0);
    expect(reads({ x: "x", y: "y", color: "cohort", shape: "x" })).toBe(0);
    expect(reads({ x: "x", y: "y", color: "cohort", shape: "cohort" })).toBeGreaterThan(0);
  });

  it("makes the key of a repeated category once", () => {
    const day = new Date("2026-01-01");
    const spec = gg(
      { x: [1], y: [2], day: ["a"] },
      aes({ x: "x", y: "y", color: "day", shape: "day" }),
    )
      .geomPoint()
      .spec();
    const evidence = resolveLayerFieldEvidence({ ...spec }, {}, DEFAULT_VALIDATE_LIMITS);
    if (evidence.status !== "ok") throw new Error(evidence.status);
    Object.defineProperty(evidence.plot!.get("day")!, "values", {
      value: Array.from({ length: 500 }, () => day),
    });
    const toJSON = spyOn(day, "toJSON");
    collectUnmergedParallelGuideAdvisories({ ...spec }, evidence.layers, evidence.plot);
    expect(toJSON).toHaveBeenCalledTimes(2);
  });

  it("keeps -0 apart from 0 in a domain", () => {
    const warnings = (values: number[]) =>
      expectValidAndLint(
        {
          data: { values: values.map((g) => ({ x: g, y: g, g })) },
          aes: {
            x: { field: "x" },
            y: { field: "y" },
            color: { field: "g" },
            shape: { field: "g" },
          },
          layers: [{ geom: "point" }],
          scales: { color: { type: "ordinal", domain: [0] }, shape: { type: "ordinal" } },
          guides: { shape: { type: "legend", position: "bottom" } },
        },
        UNMERGED_CODE,
      ).length;
    expect(warnings([0, 0])).toBe(1);
    expect(warnings([0, -0])).toBe(0);
  });

  it("names position when secondary guide sets a conflicting position", () => {
    const spec = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
      .geomPoint()
      .guides({
        color: guideLegend({ position: "bottom" }),
        shape: guideLegend({ position: "right" }),
      })
      .labs({ title: "Split position", x: "X", y: "Y" })
      .spec();

    const hits = expectValidAndLint(spec, UNMERGED_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.path).toBe("/guides/shape");
    expect(hits[0]!.message).toContain("position differs");
    expect(hits[0]!.message).toContain("color");
    expect(hits[0]!.message).toContain("shape");
  });

  it("names title and points to /labs/<channel> when only labs differ, and pluralizes multiple mismatches", () => {
    const labsOnly = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
      .geomPoint()
      .labs({ title: "Split title", x: "X", y: "Y", color: "Color cohort", shape: "Shape cohort" })
      .spec();

    const labHits = expectValidAndLint(labsOnly, UNMERGED_CODE);
    expect(labHits).toHaveLength(1);
    expect(labHits[0]!.path).toBe("/labs/shape");
    expect(labHits[0]!.message).toContain("title differs");

    const multiMismatch = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
      .geomPoint()
      .guides({
        color: guideLegend({ position: "bottom", title: "Color" }),
        shape: guideLegend({ position: "right", title: "Shape" }),
      })
      .labs({ title: "Split multi", x: "X", y: "Y" })
      .spec();

    const multiHits = expectValidAndLint(multiMismatch, UNMERGED_CODE);
    expect(multiHits).toHaveLength(1);
    expect(multiHits[0]!.message).toContain("position, title differ.");
  });

  it("names theme when guide theme overrides differ", () => {
    const spec = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
      .geomPoint()
      .guides({
        color: guideLegend({ position: "right", theme: { blockGap: 24 } }),
        shape: guideLegend({ position: "right", theme: { blockGap: 8 } }),
      })
      .labs({ title: "Split theme", x: "X", y: "Y" })
      .spec();

    const hits = expectValidAndLint(spec, UNMERGED_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toContain("theme");
  });

  it("names source when per-layer bindings cannot merge", () => {
    const unmappedPoint = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort" }))
      .geomPoint()
      .geomPoint({ aes: aes({ shape: "cohort" }) })
      .labs({ title: "Unmapped point shape", x: "X", y: "Y" })
      .spec();
    const hits = expectValidAndLint(unmappedPoint, UNMERGED_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toContain("source");

    const uncoloredPoints = gg(cohortRows, aes({ x: "x", y: "y" }))
      .geomLine({ aes: aes({ color: "cohort" }) })
      .geomPoint({ aes: aes({ shape: "cohort" }) })
      .labs({ title: "Uncolored points", x: "X", y: "Y" })
      .spec();
    const linePointHits = expectValidAndLint(uncoloredPoints, UNMERGED_CODE);
    expect(linePointHits).toHaveLength(1);
    expect(linePointHits[0]!.message).toContain("source");
  });

  it("names scaleType when a discrete paint guide pairs with a binned style guide", () => {
    const numericRows = [
      { x: 1, y: 2, score: 10 },
      { x: 2, y: 4, score: 20 },
      { x: 3, y: 3, score: 30 },
    ];
    const spec = {
      data: { values: numericRows },
      aes: {
        x: { field: "x" },
        y: { field: "y" },
        color: { field: "score" },
        shape: { field: "score" },
      },
      layers: [{ geom: "point" }],
      scales: {
        color: { type: "ordinal" },
        shape: { type: "binned" },
      },
      labs: { title: "Ordinal vs binned", x: "X", y: "Y" },
    };
    const hits = expectValidAndLint(spec, UNMERGED_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toContain("scaleType");
  });

  it("names naValue/unknownValue when NA vs unknown distinction differs", () => {
    const spec = {
      data: { values: cohortRows },
      aes: {
        x: { field: "x" },
        y: { field: "y" },
        color: { field: "cohort" },
        shape: { field: "cohort" },
      },
      layers: [{ geom: "point" }],
      scales: {
        color: { type: "ordinal", naValue: "#cccccc" },
        shape: { type: "ordinal" },
      },
      labs: { title: "NA value split", x: "X", y: "Y" },
    };
    const hits = expectValidAndLint(spec, UNMERGED_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toContain("naValue/unknownValue");
  });

  it("stays silent when guides merge cleanly under #2055 rules or are intentionally distinct", () => {
    // 1. Multi-layer GeomLine + GeomPoint on the same field merges cleanly.
    const linePoint = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort" }))
      .geomLine()
      .geomPoint({ aes: aes({ shape: "cohort" }) })
      .labs({ title: "Line+point", x: "X", y: "Y" })
      .spec();
    expect(expectValidAndLint(linePoint, UNMERGED_CODE)).toEqual([]);

    // 2. Mixed ordinal color + manual shape with guides.color inheritance merges cleanly.
    const mixedScales = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
      .geomPoint()
      .scales({
        ...scaleColorDiscrete(),
        ...scaleShapeManual({ domain: ["Control", "Treatment"], values: ["circle", "triangle"] }),
      })
      .guides({
        color: guideLegend({ position: "bottom", direction: "horizontal", title: "Study arm" }),
      })
      .labs({ title: "Mixed scales", x: "X", y: "Y" })
      .spec();
    expect(expectValidAndLint(mixedScales, UNMERGED_CODE)).toEqual([]);

    // 3. When both color and fill are mapped and shape merges cleanly with color, stay silent.
    const colorFillShape = gg(
      cohortRows,
      aes({ x: "x", y: "y", color: "cohort", fill: "cohort", shape: "cohort" }),
    )
      .geomPoint()
      .guides({
        color: guideLegend({ position: "bottom", title: "Stroke" }),
        fill: guideLegend({ position: "right", title: "Fill" }),
        shape: guideLegend({ position: "bottom", title: "Stroke" }),
      })
      .labs({ title: "Color+fill+shape", x: "X", y: "Y" })
      .spec();
    expect(expectValidAndLint(colorFillShape, UNMERGED_CODE)).toEqual([]);

    // 4. Explicit colorbar or omitted paint scale paired with binned style on named dataset stays silent.
    const colorbarNamed = {
      data: { name: "measurements" },
      aes: {
        x: { field: "x" },
        y: { field: "y" },
        color: { field: "temp" },
        shape: { field: "temp" },
      },
      layers: [{ geom: "point" }],
      guides: {
        color: { type: "colorbar", position: "bottom" },
        shape: { type: "legend", position: "right" },
      },
      labs: { title: "Colorbar", x: "X", y: "Y" },
    };
    expect(expectValidAndLint(colorbarNamed, UNMERGED_CODE)).toEqual([]);

    const binnedNamed = {
      data: { name: "scores" },
      aes: {
        x: { field: "x" },
        y: { field: "y" },
        color: { field: "score" },
        shape: { field: "score" },
      },
      layers: [{ geom: "point" }],
      scales: { shape: { type: "binned" } },
      labs: { title: "Binned named", x: "X", y: "Y" },
    };
    expect(expectValidAndLint(binnedNamed, UNMERGED_CODE)).toEqual([]);

    // 5. Single-entry manual secondary without explicit domain is suppressed by core.
    const singleManualShape = gg(
      [{ x: 1, y: 2, cohort: "Control" }],
      aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }),
    )
      .geomPoint()
      .scales({ ...scaleColorDiscrete(), ...scaleShapeManual({ values: ["circle"] }) })
      .guides({
        color: guideLegend({ position: "bottom" }),
        shape: guideLegend({ position: "right" }),
      })
      .labs({ title: "Single manual shape", x: "X", y: "Y" })
      .spec();
    expect(expectValidAndLint(singleManualShape, UNMERGED_CODE)).toEqual([]);

    // 6. Scaled constant expands paint domain beyond style domain -> different domains.
    const scaledConstantExtra = {
      data: { values: cohortRows },
      aes: {
        x: { field: "x" },
        y: { field: "y" },
        color: { field: "cohort" },
        shape: { field: "cohort" },
      },
      layers: [
        { geom: "point" },
        {
          geom: "hline",
          params: { yintercept: 3 },
          aes: { color: { value: "Target", scale: true } },
        },
      ],
      labs: { title: "Extra scaled constant", x: "X", y: "Y" },
    };
    expect(expectValidAndLint(scaledConstantExtra, UNMERGED_CODE)).toEqual([]);

    // 7. Different fields, different domain orders, and suppressed guides stay silent.
    const diffFields = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort", shape: "other" }))
      .geomPoint()
      .guides({
        color: guideLegend({ position: "bottom" }),
        shape: guideLegend({ position: "right" }),
      })
      .labs({ title: "Different fields", x: "X", y: "Y" })
      .spec();
    expect(expectValidAndLint(diffFields, UNMERGED_CODE)).toEqual([]);

    const diffDomain = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
      .geomPoint()
      .scales({
        ...scaleColorDiscrete({ domain: ["Control", "Treatment"] }),
        ...scaleShapeManual({ domain: ["Treatment", "Control"], values: ["circle", "square"] }),
      })
      .guides({
        color: guideLegend({ position: "bottom" }),
        shape: guideLegend({ position: "right" }),
      })
      .labs({ title: "Different domains", x: "X", y: "Y" })
      .spec();
    expect(expectValidAndLint(diffDomain, UNMERGED_CODE)).toEqual([]);

    const suppressed = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
      .geomPoint()
      .scales({ ...scaleColorDiscrete(), ...scaleShapeDiscrete() })
      .guides({
        color: guideLegend({ position: "bottom" }),
        shape: guideNone(),
      })
      .labs({ title: "Suppressed shape", x: "X", y: "Y" })
      .spec();
    expect(expectValidAndLint(suppressed, UNMERGED_CODE)).toEqual([]);
  });

  it("never throws on BigInt values in raw runtime specs", () => {
    const rawBigInt = {
      data: { name: "runtime" },
      aes: {
        x: { field: "x" },
        y: { field: "y" },
        color: { field: "cohort" },
        shape: { field: "cohort" },
      },
      layers: [
        { geom: "point" },
        { geom: "hline", params: { yintercept: 1 }, aes: { color: { value: 1n, scale: true } } },
      ],
      scales: {
        color: { type: "ordinal", domain: [1n, 2n] },
        shape: { type: "ordinal", domain: [1n, 2n] },
      },
      guides: {
        color: { type: "legend", position: "bottom", theme: { blockGap: 1n } },
        shape: { type: "legend", position: "right" },
      },
    };
    expect(() => lintSpec(rawBigInt)).not.toThrow();
  });
});
