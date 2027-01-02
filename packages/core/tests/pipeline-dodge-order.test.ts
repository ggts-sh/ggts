/**
 * Regression tests for issue #2385: dodged bars, columns, boxplots, and violins
 * keep one group order across categories and follow the trained discrete color
 * or fill scale domain.
 */
import { describe, expect, it } from "bun:test";
import { aes, gg, scaleXBinned } from "@ggts-sh/spec";

import { palmerPenguins } from "../src/data/palmer-penguins.ts";
import { runPipeline } from "../src/pipeline.ts";
import {
  flippedColRows,
  ordinalFillColors,
  rectBatch,
  rectFillsByCategory,
  rectMetricsByCategory,
  rectsLeftToRight,
  size,
  violinPaintsByCategory,
} from "./pipeline-dodge-order-helpers.ts";

describe("dodge group order (#2385)", () => {
  it("orders geomCol dodged bars by explicit scaleFillManual domain", () => {
    const model = runPipeline(
      gg(flippedColRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .scaleFillManual({ domain: ["f", "m"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    const byCat = rectFillsByCategory(model);
    expect(byCat.get("A")).toEqual(["#ff0000", "#0000ff"]);
    expect(byCat.get("B")).toEqual(["#ff0000", "#0000ff"]);
  });

  it("keeps one global order for geomCol without an explicit domain and with manual values only", () => {
    const inferred = runPipeline(
      gg(flippedColRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .spec(),
      size,
    );
    const colors = ordinalFillColors(inferred, ["m", "f"]);
    const inferredByCat = rectFillsByCategory(inferred);
    expect(inferredByCat.get("A")).toEqual(colors);
    expect(inferredByCat.get("B")).toEqual(colors);

    const manualNoDomain = runPipeline(
      gg(flippedColRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .scaleFillManual({ values: ["#0000ff", "#ff0000"] })
        .spec(),
      size,
    );
    const manualByCat = rectFillsByCategory(manualNoDomain);
    expect(manualByCat.get("A")).toEqual(["#0000ff", "#ff0000"]);
    expect(manualByCat.get("B")).toEqual(["#0000ff", "#ff0000"]);
  });

  it("orders geomBar dodged counts for explicit domain, inferred domain, and binned x", () => {
    const rows = [
      { x: "A", group: "m" },
      { x: "A", group: "f" },
      { x: "A", group: "m" },
      { x: "B", group: "f" },
      { x: "B", group: "m" },
      { x: "B", group: "f" },
    ];
    const explicit = runPipeline(
      gg(rows, aes({ x: "x", fill: "group" }))
        .geomBar({ position: "dodge" })
        .scaleFillManual({ domain: ["f", "m"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    expect(rectFillsByCategory(explicit).get("A")).toEqual(["#ff0000", "#0000ff"]);
    expect(rectFillsByCategory(explicit).get("B")).toEqual(["#ff0000", "#0000ff"]);

    const inferred = runPipeline(
      gg(rows, aes({ x: "x", fill: "group" }))
        .geomBar({ position: "dodge" })
        .spec(),
      size,
    );
    const colors = ordinalFillColors(inferred, ["m", "f"]);
    expect(rectFillsByCategory(inferred).get("A")).toEqual(colors);
    expect(rectFillsByCategory(inferred).get("B")).toEqual(colors);

    const binned = runPipeline(
      gg(
        [
          { x: 1, group: "m" },
          { x: 2, group: "f" },
          { x: 11, group: "f" },
          { x: 12, group: "m" },
        ],
        aes({ x: "x", fill: "group" }),
      )
        .geomBar({ position: "dodge" })
        .scales(scaleXBinned({ breaks: [0, 10, 20] }))
        .scaleFillManual({ domain: ["f", "m"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    expect(rectsLeftToRight(rectBatch(binned)).map((b) => b.fill)).toEqual([
      "#ff0000",
      "#0000ff",
      "#ff0000",
      "#0000ff",
    ]);
  });

  it("orders geomBoxplot and geomViolin on palmerPenguins (default and explicit domain)", () => {
    const boxDefault = runPipeline(
      gg(palmerPenguins, aes({ x: "species", y: "flipperLengthMm", fill: "sex" }))
        .geomBoxplot()
        .spec(),
      size,
    );
    const boxColors = ordinalFillColors(boxDefault, ["male", "female"]);
    for (const species of ["Adelie", "Gentoo", "Chinstrap"]) {
      expect(rectFillsByCategory(boxDefault).get(species)).toEqual(boxColors);
    }

    const boxExplicit = runPipeline(
      gg(palmerPenguins, aes({ x: "species", y: "flipperLengthMm", fill: "sex" }))
        .geomBoxplot()
        .scaleFillManual({ domain: ["female", "male"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    for (const species of ["Adelie", "Gentoo", "Chinstrap"]) {
      expect(rectFillsByCategory(boxExplicit).get(species)).toEqual(["#ff0000", "#0000ff"]);
    }

    const violinDefault = runPipeline(
      gg(palmerPenguins, aes({ x: "species", y: "flipperLengthMm", fill: "sex" }))
        .geomViolin({ n: 32, scale: "width" })
        .spec(),
      size,
    );
    const violinColors = ordinalFillColors(violinDefault, ["male", "female"]);
    for (const species of ["Adelie", "Gentoo", "Chinstrap"]) {
      expect(violinPaintsByCategory(violinDefault).get(species)).toEqual(violinColors);
    }

    const violinExplicit = runPipeline(
      gg(palmerPenguins, aes({ x: "species", y: "flipperLengthMm", fill: "sex" }))
        .geomViolin({ n: 32, scale: "width" })
        .scaleFillManual({ domain: ["female", "male"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    for (const species of ["Adelie", "Gentoo", "Chinstrap"]) {
      expect(violinPaintsByCategory(violinExplicit).get(species)).toEqual(["#ff0000", "#0000ff"]);
    }
  });

  it("keeps remaining group order when a category omits one group across geoms (preserve='total')", () => {
    const colRows = [
      { x: "A", group: "c", y: 1 },
      { x: "A", group: "b", y: 2 },
      { x: "A", group: "a", y: 3 },
      { x: "B", group: "c", y: 1 },
      { x: "B", group: "a", y: 3 },
    ];
    const colModel = runPipeline(
      gg(colRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .scaleFillManual({ domain: ["a", "b", "c"], values: ["#ff0000", "#00ff00", "#0000ff"] })
        .spec(),
      size,
    );
    expect(rectFillsByCategory(colModel).get("A")).toEqual(["#ff0000", "#00ff00", "#0000ff"]);
    expect(rectFillsByCategory(colModel).get("B")).toEqual(["#ff0000", "#0000ff"]);
    const widths = rectMetricsByCategory(colModel);
    expect(widths.get("B")![0]!.w).toBeCloseTo(widths.get("A")![0]!.w * 1.5, 3);

    const distRows = [
      ...["c", "b", "a"].flatMap((group) => [
        { x: "A", group, y: 1 },
        { x: "A", group, y: 2 },
      ]),
      { x: "B", group: "c", y: 1 },
      { x: "B", group: "c", y: 2 },
      { x: "B", group: "a", y: 1 },
      { x: "B", group: "a", y: 2 },
    ];
    const boxModel = runPipeline(
      gg(distRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomBoxplot()
        .scaleFillManual({ domain: ["a", "b", "c"], values: ["#ff0000", "#00ff00", "#0000ff"] })
        .spec(),
      size,
    );
    expect(rectFillsByCategory(boxModel).get("A")).toEqual(["#ff0000", "#00ff00", "#0000ff"]);
    expect(rectFillsByCategory(boxModel).get("B")).toEqual(["#ff0000", "#0000ff"]);

    const violinModel = runPipeline(
      gg(distRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomViolin({ n: 16, scale: "width" })
        .scaleFillManual({ domain: ["a", "b", "c"], values: ["#ff0000", "#00ff00", "#0000ff"] })
        .spec(),
      size,
    );
    expect(violinPaintsByCategory(violinModel).get("A")).toEqual(["#ff0000", "#00ff00", "#0000ff"]);
    expect(violinPaintsByCategory(violinModel).get("B")).toEqual(["#ff0000", "#0000ff"]);
  });

  it("orders by color scale domain when color is mapped without fill (violin)", () => {
    const rows = [
      { x: "A", group: "m", y: 10 },
      { x: "A", group: "m", y: 12 },
      { x: "A", group: "f", y: 1 },
      { x: "A", group: "f", y: 2 },
      { x: "B", group: "f", y: 1 },
      { x: "B", group: "f", y: 2 },
      { x: "B", group: "m", y: 10 },
      { x: "B", group: "m", y: 12 },
    ];
    const colorModel = runPipeline(
      gg(rows, aes({ x: "x", y: "y", color: "group" }))
        .geomViolin({ n: 32, scale: "width" })
        .scaleColorManual({ domain: ["f", "m"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    expect(violinPaintsByCategory(colorModel, "strokes").get("A")).toEqual(["#ff0000", "#0000ff"]);
    expect(violinPaintsByCategory(colorModel, "strokes").get("B")).toEqual(["#ff0000", "#0000ff"]);
  });

  it("orders continuous and binned x dodged columns by the fill scale domain", () => {
    const contModel = runPipeline(
      gg(
        [
          { x: 1, group: "m", y: 3 },
          { x: 1, group: "f", y: 2 },
          { x: 2, group: "f", y: 2 },
          { x: 2, group: "m", y: 3 },
        ],
        aes({ x: "x", y: "y", fill: "group" }),
      )
        .geomCol({ position: "dodge" })
        .scaleFillManual({ domain: ["f", "m"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    expect(rectsLeftToRight(rectBatch(contModel)).map((b) => b.fill)).toEqual([
      "#ff0000",
      "#0000ff",
      "#ff0000",
      "#0000ff",
    ]);

    const binModel = runPipeline(
      gg(
        [
          { x: 1, group: "m", y: 3 },
          { x: 2, group: "f", y: 2 },
          { x: 11, group: "f", y: 2 },
          { x: 12, group: "m", y: 3 },
        ],
        aes({ x: "x", y: "y", fill: "group" }),
      )
        .geomCol({ position: "dodge" })
        .scales(scaleXBinned({ breaks: [0, 10, 20] }))
        .scaleFillManual({ domain: ["f", "m"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    expect(rectsLeftToRight(rectBatch(binModel)).map((b) => b.fill)).toEqual([
      "#ff0000",
      "#0000ff",
      "#ff0000",
      "#0000ff",
    ]);
  });
});
