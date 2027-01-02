/**
 * Regression tests for issue #2385: dodged bars, columns, boxplots, and violins
 * must order groups consistently across categories and follow the trained
 * discrete color/fill scale domain.
 */
import { describe, expect, it } from "bun:test";
import { aes, gg, scaleXBinned } from "@ggts-sh/spec";

import { palmerPenguins } from "../src/data/palmer-penguins.ts";
import { bindLayer } from "../src/pipeline/bind-layer.ts";
import { buildFrame } from "../src/pipeline/frame.ts";
import { applyPosition } from "../src/pipeline/position.ts";
import { runPipeline } from "../src/pipeline.ts";
import type { RenderModel } from "../src/pipeline/types.ts";
import type { PathsBatch, RectsBatch } from "../src/scene.ts";
import { ColumnTable } from "../src/table.ts";

const size = { width: 640, height: 400 };

/** Bucket mark centers by nearest x-band category and return sorted paint values. */
function paintsByCategory(
  model: RenderModel,
  items: readonly { x: number; paint: string }[],
): Map<string, string[]> {
  const xScale = model.scales.x;
  if (xScale.type !== "band") throw new Error("expected band x scale");
  const panel = model.scene.panels[0]!;
  const groups = new Map<string, { x: number; paint: string }[]>();
  for (const item of items) {
    let best = "";
    let bestDist = Number.POSITIVE_INFINITY;
    for (const category of xScale.domain) {
      const tc = xScale.normalize(category);
      if (tc === undefined) continue;
      const dist = Math.abs(item.x - tc * panel.width);
      if (dist < bestDist) {
        bestDist = dist;
        best = category;
      }
    }
    const bucket = groups.get(best);
    if (bucket === undefined) groups.set(best, [item]);
    else bucket.push(item);
  }
  const result = new Map<string, string[]>();
  for (const [category, bucket] of groups) {
    result.set(
      category,
      bucket.toSorted((a, b) => a.x - b.x).map((entry) => entry.paint),
    );
  }
  return result;
}

function rectsByCategory(model: RenderModel, batch: RectsBatch): Map<string, string[]> {
  return paintsByCategory(
    model,
    Array.from({ length: batch.rects.length / 4 }, (_, i) => ({
      x: batch.rects[i * 4]! + batch.rects[i * 4 + 2]! / 2,
      paint: batch.fills?.[i] ?? "",
    })),
  );
}

function violinsByCategory(
  model: RenderModel,
  batch: PathsBatch,
  channel: "fills" | "strokes" = "fills",
): Map<string, string[]> {
  const paints = channel === "fills" ? batch.fills : batch.strokes;
  return paintsByCategory(
    model,
    Array.from({ length: batch.pathOffsets.length - 1 }, (_, i) => {
      const start = batch.pathOffsets[i]!;
      const end = batch.pathOffsets[i + 1]!;
      let sumX = 0;
      for (let v = start; v < end; v++) sumX += batch.positions[v * 2]!;
      return { x: sumX / (end - start), paint: paints?.[i] ?? "" };
    }),
  );
}

const flippedColRows = [
  { x: "A", group: "m", y: 3 },
  { x: "A", group: "f", y: 2 },
  { x: "B", group: "f", y: 2 },
  { x: "B", group: "m", y: 3 },
];

describe("dodge group order (#2385)", () => {
  it("orders geomCol dodged bars by explicit scaleFillManual domain across flipped rows", () => {
    const model = runPipeline(
      gg(flippedColRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .scaleFillManual({ domain: ["f", "m"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    const batch = model.scene.batches.find((b) => b.kind === "rects") as RectsBatch;
    const byCat = rectsByCategory(model, batch);
    expect(byCat.get("A")).toEqual(["#ff0000", "#0000ff"]);
    expect(byCat.get("B")).toEqual(["#ff0000", "#0000ff"]);
  });

  it("keeps one global order across flipped rows for geomCol without an explicit domain", () => {
    const model = runPipeline(
      gg(flippedColRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .spec(),
      size,
    );
    const fillScale = model.scales.fill;
    if (fillScale?.kind !== "ordinal") throw new Error("expected ordinal fill scale");
    const mColor = fillScale.scale.colorOf("m")!;
    const fColor = fillScale.scale.colorOf("f")!;
    const batch = model.scene.batches.find((b) => b.kind === "rects") as RectsBatch;
    const byCat = rectsByCategory(model, batch);
    // Global first-seen order in flippedColRows is "m" then "f".
    expect(byCat.get("A")).toEqual([mColor, fColor]);
    expect(byCat.get("B")).toEqual([mColor, fColor]);
  });

  it("orders geomBar (count stat) dodged bars consistently across flipped rows", () => {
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
    const explicitByCat = rectsByCategory(
      explicit,
      explicit.scene.batches.find((b) => b.kind === "rects") as RectsBatch,
    );
    expect(explicitByCat.get("A")).toEqual(["#ff0000", "#0000ff"]);
    expect(explicitByCat.get("B")).toEqual(["#ff0000", "#0000ff"]);

    const inferred = runPipeline(
      gg(rows, aes({ x: "x", fill: "group" }))
        .geomBar({ position: "dodge" })
        .spec(),
      size,
    );
    const fillScale = inferred.scales.fill;
    if (fillScale?.kind !== "ordinal") throw new Error("expected ordinal fill scale");
    const mColor = fillScale.scale.colorOf("m")!;
    const fColor = fillScale.scale.colorOf("f")!;
    const inferredByCat = rectsByCategory(
      inferred,
      inferred.scene.batches.find((b) => b.kind === "rects") as RectsBatch,
    );
    expect(inferredByCat.get("A")).toEqual([mColor, fColor]);
    expect(inferredByCat.get("B")).toEqual([mColor, fColor]);
  });

  it("orders geomBoxplot consistently on palmerPenguins (default and explicit domain)", () => {
    const defaultModel = runPipeline(
      gg(palmerPenguins, aes({ x: "species", y: "flipperLengthMm", fill: "sex" }))
        .geomBoxplot()
        .spec(),
      size,
    );
    const defaultFill = defaultModel.scales.fill;
    if (defaultFill?.kind !== "ordinal") throw new Error("expected ordinal fill scale");
    const maleColor = defaultFill.scale.colorOf("male")!;
    const femaleColor = defaultFill.scale.colorOf("female")!;
    const defaultBySpecies = rectsByCategory(
      defaultModel,
      defaultModel.scene.batches.find((b) => b.kind === "rects") as RectsBatch,
    );
    // palmerPenguins row 0 is male, so default global domain is ["male", "female"].
    expect(defaultBySpecies.get("Adelie")).toEqual([maleColor, femaleColor]);
    expect(defaultBySpecies.get("Gentoo")).toEqual([maleColor, femaleColor]);
    expect(defaultBySpecies.get("Chinstrap")).toEqual([maleColor, femaleColor]);

    const explicitModel = runPipeline(
      gg(palmerPenguins, aes({ x: "species", y: "flipperLengthMm", fill: "sex" }))
        .geomBoxplot()
        .scaleFillManual({ domain: ["female", "male"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    const explicitBySpecies = rectsByCategory(
      explicitModel,
      explicitModel.scene.batches.find((b) => b.kind === "rects") as RectsBatch,
    );
    expect(explicitBySpecies.get("Adelie")).toEqual(["#ff0000", "#0000ff"]);
    expect(explicitBySpecies.get("Gentoo")).toEqual(["#ff0000", "#0000ff"]);
    expect(explicitBySpecies.get("Chinstrap")).toEqual(["#ff0000", "#0000ff"]);
  });

  it("orders geomViolin consistently on palmerPenguins (default and explicit domain)", () => {
    const defaultModel = runPipeline(
      gg(palmerPenguins, aes({ x: "species", y: "flipperLengthMm", fill: "sex" }))
        .geomViolin({ n: 32, scale: "width" })
        .spec(),
      size,
    );
    const defaultFill = defaultModel.scales.fill;
    if (defaultFill?.kind !== "ordinal") throw new Error("expected ordinal fill scale");
    const maleColor = defaultFill.scale.colorOf("male")!;
    const femaleColor = defaultFill.scale.colorOf("female")!;
    const defaultBySpecies = violinsByCategory(
      defaultModel,
      defaultModel.scene.batches.find((b) => b.kind === "paths") as PathsBatch,
    );
    expect(defaultBySpecies.get("Adelie")).toEqual([maleColor, femaleColor]);
    expect(defaultBySpecies.get("Gentoo")).toEqual([maleColor, femaleColor]);
    expect(defaultBySpecies.get("Chinstrap")).toEqual([maleColor, femaleColor]);

    const explicitModel = runPipeline(
      gg(palmerPenguins, aes({ x: "species", y: "flipperLengthMm", fill: "sex" }))
        .geomViolin({ n: 32, scale: "width" })
        .scaleFillManual({ domain: ["female", "male"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    const explicitBySpecies = violinsByCategory(
      explicitModel,
      explicitModel.scene.batches.find((b) => b.kind === "paths") as PathsBatch,
    );
    expect(explicitBySpecies.get("Adelie")).toEqual(["#ff0000", "#0000ff"]);
    expect(explicitBySpecies.get("Gentoo")).toEqual(["#ff0000", "#0000ff"]);
    expect(explicitBySpecies.get("Chinstrap")).toEqual(["#ff0000", "#0000ff"]);
  });

  it("keeps remaining group order when a category omits one group (preserve='total')", () => {
    const rows = [
      { x: "A", group: "c", y: 1 },
      { x: "A", group: "b", y: 2 },
      { x: "A", group: "a", y: 3 },
      { x: "B", group: "c", y: 1 },
      { x: "B", group: "a", y: 3 },
    ];
    const model = runPipeline(
      gg(rows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .scaleFillManual({ domain: ["a", "b", "c"], values: ["#ff0000", "#00ff00", "#0000ff"] })
        .spec(),
      size,
    );
    const batch = model.scene.batches.find((b) => b.kind === "rects") as RectsBatch;
    const byCat = rectsByCategory(model, batch);
    expect(byCat.get("A")).toEqual(["#ff0000", "#00ff00", "#0000ff"]);
    expect(byCat.get("B")).toEqual(["#ff0000", "#0000ff"]);
    // Category B divides the full band width across its 2 present groups (preserve="total").
    const widthsA: number[] = [];
    const widthsB: number[] = [];
    const xScale = model.scales.x;
    if (xScale.type !== "band") throw new Error("expected band x scale");
    const panel = model.scene.panels[0]!;
    const midA = xScale.normalize("A")! * panel.width;
    const midB = xScale.normalize("B")! * panel.width;
    for (let i = 0; i < batch.rects.length / 4; i++) {
      const cx = batch.rects[i * 4]! + batch.rects[i * 4 + 2]! / 2;
      const w = batch.rects[i * 4 + 2]!;
      if (Math.abs(cx - midA) < Math.abs(cx - midB)) widthsA.push(w);
      else widthsB.push(w);
    }
    expect(widthsB[0]!).toBeCloseTo(widthsA[0]! * 1.5, 3);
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
    const byCat = violinsByCategory(
      colorModel,
      colorModel.scene.batches.find((b) => b.kind === "paths") as PathsBatch,
      "strokes",
    );
    expect(byCat.get("A")).toEqual(["#ff0000", "#0000ff"]);
    expect(byCat.get("B")).toEqual(["#ff0000", "#0000ff"]);
  });

  it("respects explicit aes.group order when no discrete fill/color scale exists", () => {
    const model = runPipeline(
      gg(flippedColRows, aes({ x: "x", y: "y", group: "group" }))
        .geomCol({ position: "dodge" })
        .spec(),
      size,
    );
    const batch = model.scene.batches.find((b) => b.kind === "rects") as RectsBatch;
    const xScale = model.scales.x;
    if (xScale.type !== "band") throw new Error("expected band x scale");
    const panel = model.scene.panels[0]!;
    // "m" has y=3 (taller bar), "f" has y=2 (shorter bar). Global first-seen order of group is m then f.
    for (const cat of ["A", "B"]) {
      const center = xScale.normalize(cat)! * panel.width;
      const bars: { x: number; h: number }[] = [];
      for (let i = 0; i < batch.rects.length / 4; i++) {
        const cx = batch.rects[i * 4]! + batch.rects[i * 4 + 2]! / 2;
        if (Math.abs(cx - center) < panel.width * 0.25) {
          bars.push({ x: cx, h: batch.rects[i * 4 + 3]! });
        }
      }
      bars.sort((a, b) => a.x - b.x);
      expect(bars).toHaveLength(2);
      expect(bars[0]!.h).toBeGreaterThan(bars[1]!.h);
    }
  });

  it("orders continuous and binned x dodged bars by the fill scale domain", () => {
    const continuousRows = [
      { x: 1, group: "m", y: 3 },
      { x: 1, group: "f", y: 2 },
      { x: 2, group: "f", y: 2 },
      { x: 2, group: "m", y: 3 },
    ];
    const continuousModel = runPipeline(
      gg(continuousRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .scaleFillManual({ domain: ["f", "m"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    const contBatch = continuousModel.scene.batches.find((b) => b.kind === "rects") as RectsBatch;
    const contBars = Array.from({ length: 4 }, (_, i) => ({
      x: contBatch.rects[i * 4]!,
      fill: contBatch.fills![i]!,
    })).toSorted((a, b) => a.x - b.x);
    expect(contBars.map((b) => b.fill)).toEqual(["#ff0000", "#0000ff", "#ff0000", "#0000ff"]);

    const binnedRows = [
      { x: 1, group: "m", y: 3 },
      { x: 2, group: "f", y: 2 },
      { x: 11, group: "f", y: 2 },
      { x: 12, group: "m", y: 3 },
    ];
    const binnedModel = runPipeline(
      gg(binnedRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .scales(scaleXBinned({ breaks: [0, 10, 20] }))
        .scaleFillManual({ domain: ["f", "m"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    const binBatch = binnedModel.scene.batches.find((b) => b.kind === "rects") as RectsBatch;
    const binBars = Array.from({ length: 4 }, (_, i) => ({
      x: binBatch.rects[i * 4]!,
      fill: binBatch.fills![i]!,
    })).toSorted((a, b) => a.x - b.x);
    expect(binBars.map((b) => b.fill)).toEqual(["#ff0000", "#0000ff", "#ff0000", "#0000ff"]);
  });

  it("places out-of-domain and null fill values after explicit domain entries", () => {
    const rows = [
      { x: "A", group: null as string | null, y: 1 },
      { x: "A", group: "other", y: 2 },
      { x: "A", group: "m", y: 3 },
      { x: "A", group: "f", y: 4 },
    ];
    const model = runPipeline(
      gg(rows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .scaleFillManual({ domain: ["f", "m"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    const batch = model.scene.batches.find((b) => b.kind === "rects") as RectsBatch;
    // Heights distinguish rows: f=4, m=3, other=2, null=1.
    const bars = Array.from({ length: 4 }, (_, i) => ({
      x: batch.rects[i * 4]!,
      h: batch.rects[i * 4 + 3]!,
    })).toSorted((a, b) => a.x - b.x);
    expect(bars[0]!.h).toBeGreaterThan(bars[1]!.h);
    expect(bars[1]!.h).toBeGreaterThan(bars[2]!.h);
    expect(bars[2]!.h).toBeGreaterThan(bars[3]!.h);
  });

  it("orders dodge slots globally even when applyPosition is called directly", () => {
    const table = ColumnTable.fromRows(flippedColRows);
    const binding = bindLayer(
      {
        geom: "col",
        aes: { x: { field: "x" }, y: { field: "y" }, fill: { field: "group" } },
        position: "dodge",
      },
      0,
      table,
      [],
    );
    const frame = buildFrame(binding, table, { warnings: [], advisories: [] });
    applyPosition(frame, [], table);
    expect([...frame.dodge!.slot]).toEqual([0, 1, 1, 0]);
    expect([...frame.dodge!.slotCounts]).toEqual([2, 2, 2, 2]);
  });

  it("orders by explicit scaleFillOrdinal domain and keeps scaleFillIdentity consistent globally", () => {
    const ordinalModel = runPipeline(
      gg(flippedColRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .scaleFillOrdinal({ domain: ["f", "m"] })
        .spec(),
      size,
    );
    const ordinalFill = ordinalModel.scales.fill;
    if (ordinalFill?.kind !== "ordinal") throw new Error("expected ordinal fill scale");
    const fColor = ordinalFill.scale.colorOf("f")!;
    const mColor = ordinalFill.scale.colorOf("m")!;
    const ordinalByCat = rectsByCategory(
      ordinalModel,
      ordinalModel.scene.batches.find((b) => b.kind === "rects") as RectsBatch,
    );
    expect(ordinalByCat.get("A")).toEqual([fColor, mColor]);
    expect(ordinalByCat.get("B")).toEqual([fColor, mColor]);

    const identityRows = [
      { x: "A", group: "#0000ff", y: 3 },
      { x: "A", group: "#ff0000", y: 2 },
      { x: "B", group: "#ff0000", y: 2 },
      { x: "B", group: "#0000ff", y: 3 },
    ];
    const identityModel = runPipeline(
      gg(identityRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .scaleFillIdentity()
        .spec(),
      size,
    );
    const identityByCat = rectsByCategory(
      identityModel,
      identityModel.scene.batches.find((b) => b.kind === "rects") as RectsBatch,
    );
    expect(identityByCat.get("A")).toEqual(["#0000ff", "#ff0000"]);
    expect(identityByCat.get("B")).toEqual(["#0000ff", "#ff0000"]);
  });

  it("keeps one global dodge order across faceted panels with flipped row orders", () => {
    const rows = [
      { panel: "p1", x: "A", group: "m", y: 3 },
      { panel: "p1", x: "A", group: "f", y: 2 },
      { panel: "p2", x: "A", group: "f", y: 2 },
      { panel: "p2", x: "A", group: "m", y: 3 },
    ];
    const model = runPipeline(
      gg(rows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .facet({ wrap: "panel" })
        .spec(),
      size,
    );
    const fillScale = model.scales.fill;
    if (fillScale?.kind !== "ordinal") throw new Error("expected ordinal fill scale");
    const mColor = fillScale.scale.colorOf("m")!;
    const fColor = fillScale.scale.colorOf("f")!;
    const rectBatches = model.scene.batches.filter((b): b is RectsBatch => b.kind === "rects");
    expect(rectBatches).toHaveLength(2);
    for (const batch of rectBatches) {
      const bars = Array.from({ length: 2 }, (_, i) => ({
        x: batch.rects[i * 4]!,
        fill: batch.fills![i]!,
      })).toSorted((a, b) => a.x - b.x);
      expect(bars.map((b) => b.fill)).toEqual([mColor, fColor]);
    }
  });
});
