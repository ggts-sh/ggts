/**
 * Edge-case regression tests for issue #2385: explicit aes.group, prevScales,
 * rowFilters, null and out-of-domain values, facets, and frame immutability.
 */
import { describe, expect, it } from "bun:test";
import { aes, gg } from "@ggts-sh/spec";

import { EDITION_DEFAULTS } from "../src/editions.ts";
import { bindLayer } from "../src/pipeline/bind-layer.ts";
import { finalize } from "../src/pipeline/finalize.ts";
import { buildFrame } from "../src/pipeline/frame.ts";
import { applyPosition } from "../src/pipeline/position.ts";
import { preparePipelineRun, runAtSize } from "../src/pipeline/prepare-run.ts";
import { runPipeline } from "../src/pipeline.ts";
import type { RectsBatch } from "../src/scene.ts";
import { ColumnTable } from "../src/table.ts";
import {
  flippedColRows,
  ordinalFillColors,
  rectFillsByCategory,
  rectMetricsByCategory,
  rectsLeftToRight,
  size,
} from "./pipeline-dodge-order-helpers.ts";

describe("dodge group order edge cases (#2385)", () => {
  it("uses explicit aes.group order without a fill/color scale and trained fill domain with prevScales", () => {
    const groupOnly = runPipeline(
      gg(flippedColRows, aes({ x: "x", y: "y", group: "group" }))
        .geomCol({ position: "dodge" })
        .spec(),
      size,
    );
    // "m" has y=3 (taller) and appears before "f" (y=2).
    for (const cat of ["A", "B"]) {
      const bars = rectMetricsByCategory(groupOnly).get(cat)!;
      expect(bars[0]!.h).toBeGreaterThan(bars[1]!.h);
    }

    const base = runPipeline(
      gg(
        [
          { x: "A", f: "f1", g: "g1", y: 1 },
          { x: "A", f: "f2", g: "g2", y: 2 },
        ],
        aes({ x: "x", y: "y", fill: "f", group: "g" }),
      )
        .geomCol({ position: "dodge" })
        .spec(),
      size,
    );
    const next = runPipeline(
      gg(
        [
          { x: "A", f: "f2", g: "g2", y: 2 },
          { x: "A", f: "f1", g: "g1", y: 1 },
        ],
        aes({ x: "x", y: "y", fill: "f", group: "g" }),
      )
        .geomCol({ position: "dodge" })
        .spec(),
      { ...size, prevScales: base.scales.state },
    );
    expect(rectFillsByCategory(next).get("A")).toEqual(ordinalFillColors(next, ["f1", "f2"]));
  });

  it("handles out-of-domain values, explicit null domain entries, and grow-mode raw indices", () => {
    const oodRows = [
      { x: "A", group: null as string | null, y: 1 },
      { x: "A", group: "other", y: 2 },
      { x: "A", group: "m", y: 3 },
      { x: "A", group: "f", y: 4 },
      { x: "B", group: "f", y: 4 },
      { x: "B", group: "m", y: 3 },
      { x: "B", group: "other", y: 2 },
      { x: "B", group: null as string | null, y: 1 },
    ];
    const oodModel = runPipeline(
      gg(oodRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .scaleFillManual({ domain: ["f", "m"], values: ["#ff0000", "#0000ff"] })
        .spec(),
      size,
    );
    for (const cat of ["A", "B"]) {
      const hs = rectMetricsByCategory(oodModel)
        .get(cat)!
        .map((b) => b.h);
      expect(hs[0]!).toBeGreaterThan(hs[1]!);
      expect(hs[1]!).toBeGreaterThan(hs[2]!);
      expect(hs[2]!).toBeGreaterThan(hs[3]!);
    }

    const nullFirst = runPipeline(
      gg(
        [
          { x: "A", group: "m", y: 3 },
          { x: "A", group: "f", y: 2 },
          { x: "A", group: null as string | null, y: 1 },
        ],
        aes({ x: "x", y: "y", fill: "group" }),
      )
        .geomCol({ position: "dodge" })
        .scaleFillOrdinal({ domain: [null, "f", "m"] })
        .spec(),
      size,
    );
    const nullFirstHeights = rectMetricsByCategory(nullFirst)
      .get("A")!
      .map((b) => b.h);
    expect(nullFirstHeights[0]!).toBeLessThan(nullFirstHeights[1]!);
    expect(nullFirstHeights[1]!).toBeLessThan(nullFirstHeights[2]!);

    const grownBase = runPipeline(
      gg(
        Array.from({ length: 10 }, (_, i) => ({ x: "A", group: `g${i}`, y: 1 })),
        aes({ x: "x", y: "y", fill: "group" }),
      )
        .geomCol({ position: "dodge" })
        .spec(),
      size,
    );
    const grownNext = runPipeline(
      gg(
        [
          { x: "A", group: "g9", y: 2 },
          { x: "A", group: null as string | null, y: 1 },
        ],
        aes({ x: "x", y: "y", fill: "group" }),
      )
        .geomCol({ position: "dodge" })
        .spec(),
      { ...size, prevScales: grownBase.scales.state },
    );
    const grownBars = rectMetricsByCategory(grownNext).get("A")!;
    expect(grownBars[0]!.h).toBeGreaterThan(grownBars[1]!.h);
  });

  it("keeps one order across faceted panels for ordinal, identity, out-of-domain, and aes.group", () => {
    const panels = (
      rows: Record<string, unknown>[],
      specFn: (builder: ReturnType<typeof gg>) => ReturnType<typeof gg>,
    ): RectsBatch[] =>
      runPipeline(
        specFn(gg(rows, aes({ x: "x", y: "y", fill: "group" })).geomCol({ position: "dodge" }))
          .facet({ wrap: "panel" })
          .spec(),
        size,
      ).scene.batches.filter((b): b is RectsBatch => b.kind === "rects");

    const ordinalRows = [
      { panel: "p1", x: "A", group: "m", y: 3 },
      { panel: "p1", x: "A", group: "f", y: 2 },
      { panel: "p2", x: "A", group: "f", y: 2 },
      { panel: "p2", x: "A", group: "m", y: 3 },
    ];
    const ordinalModel = runPipeline(
      gg(ordinalRows, aes({ x: "x", y: "y", fill: "group" }))
        .geomCol({ position: "dodge" })
        .facet({ wrap: "panel" })
        .spec(),
      size,
    );
    const expectedOrdinal = ordinalFillColors(ordinalModel, ["m", "f"]);
    for (const batch of ordinalModel.scene.batches.filter(
      (b): b is RectsBatch => b.kind === "rects",
    )) {
      expect(rectsLeftToRight(batch).map((b) => b.fill)).toEqual(expectedOrdinal);
    }

    const identityBatches = panels(
      [
        { panel: "p1", x: "A", group: "#0000ff", y: 3 },
        { panel: "p1", x: "A", group: "#ff0000", y: 2 },
        { panel: "p2", x: "A", group: "#ff0000", y: 2 },
        { panel: "p2", x: "A", group: "#0000ff", y: 3 },
      ],
      (b) => b.scaleFillIdentity(),
    );
    for (const batch of identityBatches) {
      expect(rectsLeftToRight(batch).map((r) => r.fill)).toEqual(["#0000ff", "#ff0000"]);
    }

    const oodBatches = panels(
      [
        { panel: "p1", x: "A", group: "a", y: 3 },
        { panel: "p1", x: "A", group: "o2", y: 2 },
        { panel: "p1", x: "A", group: "o1", y: 1 },
        { panel: "p2", x: "A", group: "o1", y: 1 },
        { panel: "p2", x: "A", group: "o2", y: 2 },
        { panel: "p2", x: "A", group: "a", y: 3 },
      ],
      (b) => b.scaleFillManual({ domain: ["a"], values: ["#00ff00"] }),
    );
    for (const batch of oodBatches) {
      const hs = rectsLeftToRight(batch).map((r) => r.h);
      expect(hs[0]!).toBeGreaterThan(hs[1]!);
      expect(hs[1]!).toBeGreaterThan(hs[2]!);
    }

    const groupModel = runPipeline(
      gg(ordinalRows, aes({ x: "x", y: "y", group: "group" }))
        .geomCol({ position: "dodge" })
        .facet({ wrap: "panel" })
        .spec(),
      size,
    );
    for (const batch of groupModel.scene.batches.filter(
      (b): b is RectsBatch => b.kind === "rects",
    )) {
      const hs = rectsLeftToRight(batch).map((r) => r.h);
      expect(hs[0]!).toBeGreaterThan(hs[1]!);
    }
  });

  it("orders dodge slots by global series order when applyPosition runs alone", () => {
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

  it("does not mutate finalized panel frames when applying explicit scale domain order", () => {
    const spec = gg(flippedColRows, aes({ x: "x", y: "y", fill: "group" }))
      .geomCol({ position: "dodge" })
      .scaleFillManual({ domain: ["f", "m"], values: ["#ff0000", "#0000ff"] })
      .spec();
    const run = preparePipelineRun(spec, { editions: EDITION_DEFAULTS });
    const before = [...run.prepared.panelFrames[0]![0]!.dodge!.slot];
    const model = finalize(runAtSize(run, size));
    expect([...run.prepared.panelFrames[0]![0]!.dodge!.slot]).toEqual(before);
    expect(rectFillsByCategory(model).get("A")).toEqual(["#ff0000", "#0000ff"]);
    expect(rectFillsByCategory(model).get("B")).toEqual(["#ff0000", "#0000ff"]);
  });

  it("keeps sourceTable fill domain order under rowFilters with explicit aes.group", () => {
    const rows = [
      { x: "A", f: "f1", g: "g1", tag: "drop", y: 1 },
      { x: "A", f: "f2", g: "g2", tag: "keep", y: 2 },
      { x: "A", f: "f1", g: "g1", tag: "keep", y: 3 },
    ];
    const model = runPipeline(
      gg(rows, aes({ x: "x", y: "y", fill: "f", group: "g", alpha: "tag" }))
        .geomCol({ position: "dodge" })
        .spec(),
      {
        ...size,
        rowFilters: [{ scale: "alpha", field: "tag", mode: "exclude", values: ["drop"] }],
      },
    );
    expect(rectFillsByCategory(model).get("A")).toEqual(ordinalFillColors(model, ["f1", "f2"]));
  });
});
