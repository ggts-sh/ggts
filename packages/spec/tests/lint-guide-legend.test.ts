/**
 * Guide legend lint rules: `unicode-shape-in-legend-label` and `unmerged-parallel-guides`.
 * Seam: `lintSpec()` and `validate(spec, { lint: true })`.
 */
import { describe, expect, it } from "bun:test";

import {
  aes,
  gg,
  guideLegend,
  guideNone,
  scaleColorDiscrete,
  scaleShapeDiscrete,
  scaleShapeManual,
} from "../src/index.ts";
import { LINT_CATALOG, lintSpec, type SpecAdvisory } from "../src/lint.ts";
import { validate } from "../src/validate.ts";

const UNICODE_CODE = "unicode-shape-in-legend-label";
const UNMERGED_CODE = "unmerged-parallel-guides";

const advisoriesByCode = (spec: unknown, code: SpecAdvisory["code"]) =>
  lintSpec(spec).filter((advisory) => advisory.code === code);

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

    const hits = advisoriesByCode(spec, UNICODE_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.path).toBe("/layers/0/aes/color");
    expect(hits[0]!.message).toContain("● Control");
    expect(hits[0]!.suggestion?.description).toMatch(/shape|linetype|plain/i);

    const validated = validate(spec, { lint: true });
    expect(validated.ok).toBe(true);
    expect(validated.advisories?.some((a) => a.code === UNICODE_CODE)).toBe(true);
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

    const hits = advisoriesByCode(spec, UNICODE_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toContain("Observed (solid)");
  });

  it("flags Unicode shapes in scale domain, scale labels, layer-local data, and scaled constants", () => {
    const fromDomain = {
      aes: { x: { field: "x" }, y: { field: "y" }, fill: { field: "group" } },
      layers: [{ geom: "col" }],
      scales: { fill: { type: "ordinal", domain: ["★ Primary", "☆ Secondary"] } },
      labs: { title: "Domain shapes", x: "X", y: "Y" },
    };
    const domainHits = advisoriesByCode(fromDomain, UNICODE_CODE);
    expect(domainHits).toHaveLength(1);
    expect(domainHits[0]!.path).toBe("/scales/fill/domain");

    const fromScaleLabels = {
      aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "group" } },
      layers: [{ geom: "point" }],
      scales: { color: { type: "ordinal", labels: ["● Alpha", "■ Beta"] } },
      labs: { title: "Scale labels", x: "X", y: "Y" },
    };
    const labelHits = advisoriesByCode(fromScaleLabels, UNICODE_CODE);
    expect(labelHits).toHaveLength(1);
    expect(labelHits[0]!.path).toBe("/scales/color/labels");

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
    const layerHits = advisoriesByCode(fromLayerData, UNICODE_CODE);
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
    const constHits = advisoriesByCode(fromScaledConstant, UNICODE_CODE);
    expect(constHits).toHaveLength(1);
    expect(constHits[0]!.path).toBe("/layers/0/aes/color");
  });

  it("stays silent on ordinary text labels, suppressed guides, unmapped fields, and continuous scales", () => {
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
    expect(advisoriesByCode(ordinary, UNICODE_CODE)).toEqual([]);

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
    expect(advisoriesByCode(suppressed, UNICODE_CODE)).toEqual([]);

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
    expect(advisoriesByCode(xOnly, UNICODE_CODE)).toEqual([]);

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
    expect(advisoriesByCode(continuous, UNICODE_CODE)).toEqual([]);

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
    expect(advisoriesByCode(dual, UNICODE_CODE)).toHaveLength(1);
  });
});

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

  it("names position when secondary guide sets a conflicting position", () => {
    const spec = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
      .geomPoint()
      .guides({
        color: guideLegend({ position: "bottom" }),
        shape: guideLegend({ position: "right" }),
      })
      .labs({ title: "Split position", x: "X", y: "Y" })
      .spec();

    const hits = advisoriesByCode(spec, UNMERGED_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.path).toBe("/guides/shape");
    expect(hits[0]!.message).toContain("position");
    expect(hits[0]!.message).toContain("color");
    expect(hits[0]!.message).toContain("shape");
  });

  it("names title when labs or guides give conflicting titles", () => {
    const spec = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
      .geomPoint()
      .labs({ title: "Split title", x: "X", y: "Y", color: "Color cohort", shape: "Shape cohort" })
      .spec();

    const hits = advisoriesByCode(spec, UNMERGED_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toContain("title");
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

    const hits = advisoriesByCode(spec, UNMERGED_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toContain("theme");
  });

  it("names source when per-layer bindings cannot merge", () => {
    const unmappedPoint = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort" }))
      .geomPoint()
      .geomPoint({ aes: aes({ shape: "cohort" }) })
      .labs({ title: "Unmapped point shape", x: "X", y: "Y" })
      .spec();
    const hits = advisoriesByCode(unmappedPoint, UNMERGED_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toContain("source");

    const uncoloredPoints = gg(cohortRows, aes({ x: "x", y: "y" }))
      .geomLine({ aes: aes({ color: "cohort" }) })
      .geomPoint({ aes: aes({ shape: "cohort" }) })
      .labs({ title: "Uncolored points", x: "X", y: "Y" })
      .spec();
    const linePointHits = advisoriesByCode(uncoloredPoints, UNMERGED_CODE);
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
    const hits = advisoriesByCode(spec, UNMERGED_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toContain("scaleType");
  });

  it("names labels when explicit scale labels differ", () => {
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
        color: { type: "ordinal", labels: ["Control group", "Treatment group"] },
        shape: { type: "ordinal", labels: ["Ctrl", "Trt"] },
      },
      labs: { title: "Split labels", x: "X", y: "Y" },
    };
    const hits = advisoriesByCode(spec, UNMERGED_CODE);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toContain("labels");
  });

  it("stays silent when guides merge cleanly under #2055 rules or are intentionally distinct", () => {
    // 1. Multi-layer GeomLine + GeomPoint on the same field merges cleanly.
    const linePoint = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort" }))
      .geomLine()
      .geomPoint({ aes: aes({ shape: "cohort" }) })
      .labs({ title: "Line+point", x: "X", y: "Y" })
      .spec();
    expect(advisoriesByCode(linePoint, UNMERGED_CODE)).toEqual([]);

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
    expect(advisoriesByCode(mixedScales, UNMERGED_CODE)).toEqual([]);

    // 3. Different fields do not trigger.
    const diffFields = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort", shape: "other" }))
      .geomPoint()
      .guides({
        color: guideLegend({ position: "bottom" }),
        shape: guideLegend({ position: "right" }),
      })
      .labs({ title: "Different fields", x: "X", y: "Y" })
      .spec();
    expect(advisoriesByCode(diffFields, UNMERGED_CODE)).toEqual([]);

    // 4. Different domain orders do not trigger.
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
    expect(advisoriesByCode(diffDomain, UNMERGED_CODE)).toEqual([]);

    // 5. Suppressed secondary guide does not trigger unmerged-parallel-guides.
    const suppressed = gg(cohortRows, aes({ x: "x", y: "y", color: "cohort", shape: "cohort" }))
      .geomPoint()
      .scales({ ...scaleColorDiscrete(), ...scaleShapeDiscrete() })
      .guides({
        color: guideLegend({ position: "bottom" }),
        shape: guideNone(),
      })
      .labs({ title: "Suppressed shape", x: "X", y: "Y" })
      .spec();
    expect(advisoriesByCode(suppressed, UNMERGED_CODE)).toEqual([]);
  });
});
