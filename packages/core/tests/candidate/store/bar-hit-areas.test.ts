/**
 * Bars and columns split the panel into full-height hit areas. A pointer that
 * crosses a bar chart must always have a target, or the tooltip flickers in
 * each gap.
 */
import { describe, expect, it } from "bun:test";

import type { CandidateInspectMode, RenderModel } from "../../../src/index.js";
import { normalizeInteractionConfig } from "../../../src/normalize-interaction-config.js";
import { runPipeline } from "../../../src/pipeline/run-pipeline.js";

const size = { width: 600, height: 400 };
const usage = [
  { day: "Mon", tokens: 90, model: "a" },
  { day: "Tue", tokens: 10, model: "a" },
  { day: "Wed", tokens: 60, model: "a" },
];
const usageSpec = (extra: Record<string, unknown> = {}) => ({
  data: { values: usage },
  aes: { x: { field: "day" }, y: { field: "tokens" } },
  layers: [{ geom: "col" }],
  ...extra,
});

/** Bar rectangle of one source row, in plot pixels. */
function barOf(model: RenderModel, row: number) {
  for (const batch of model.scene.batches) {
    if (batch.kind !== "rects") continue;
    const at = batch.rowIndex.indexOf(row);
    if (at === -1) continue;
    const panel = model.scene.panels[batch.panelIndex]!;
    const left = panel.x + batch.rects[at * 4]!;
    const top = panel.y + batch.rects[at * 4 + 1]!;
    return {
      left,
      right: left + batch.rects[at * 4 + 2]!,
      top,
      bottom: top + batch.rects[at * 4 + 3]!,
    };
  }
  throw new Error(`no bar for row ${row}`);
}

const rowAt = (model: RenderModel, x: number, y: number, mode: CandidateInspectMode = "auto") =>
  model.viewport.panelAtOrOnly({ x, y })?.nearest({ x, y }, { mode, maxDistance: 24 })?.rowIndex;

describe("bar hit areas", () => {
  it("gives every pointer position in the panel a bar, in each discrete-bar mode", () => {
    const model = runPipeline(usageSpec(), size);
    const panel = model.scene.panels[0]!;
    for (const mode of ["auto", "exact", "x"] as const) {
      for (const y of [panel.y + 1, panel.y + panel.height / 2, panel.y + panel.height - 1]) {
        const rows: unknown[] = [];
        for (let x = panel.x + 1; x < panel.x + panel.width; x += 2) {
          const row = rowAt(model, x, y, mode);
          if (rows.at(-1) !== row) rows.push(row);
        }
        expect(rows).toEqual([0, 1, 2]);
      }
    }
  });

  it("changes bar at the midpoint of the gap", () => {
    const model = runPipeline(usageSpec(), size);
    const middle = (barOf(model, 0).right + barOf(model, 1).left) / 2;
    const y = model.scene.panels[0]!.y + 5;
    expect(rowAt(model, middle - 1, y)).toBe(0);
    expect(rowAt(model, middle + 1, y)).toBe(1);
  });

  it("splits full-width areas between horizontal bars under coord flip", () => {
    const model = runPipeline(usageSpec({ coord: { type: "flip" } }), size);
    const panel = model.scene.panels[0]!;
    // Row 1 is the short bar: the pointer is far past its end.
    const bar = barOf(model, 1);
    expect(rowAt(model, panel.x + panel.width - 2, (bar.top + bar.bottom) / 2)).toBe(1);
    const middle = (barOf(model, 0).top + bar.bottom) / 2;
    expect(rowAt(model, panel.x + 5, middle + 1)).toBe(0);
    expect(rowAt(model, panel.x + 5, middle - 1)).toBe(1);
  });

  it("gives the space above a stack to its top visible segment", () => {
    const model = runPipeline(
      {
        data: {
          values: [
            { day: "Mon", tokens: 40, model: "a" },
            { day: "Mon", tokens: 30, model: "b" },
            { day: "Mon", tokens: 0, model: "c" },
            { day: "Tue", tokens: 90, model: "a" },
          ],
        },
        aes: { x: { field: "day" }, y: { field: "tokens" }, fill: { field: "model" } },
        layers: [{ geom: "col" }],
      },
      size,
    );
    const segments = [0, 1].map((row) => ({ row, ...barOf(model, row) }));
    const top = segments.toSorted((a, b) => a.top - b.top)[0]!;
    expect(rowAt(model, (top.left + top.right) / 2, top.top - 20)).toBe(top.row);
  });

  it("gives a zero-length bar its own area", () => {
    const values = [...usage, { day: "Zed", tokens: 0, model: "a" }];
    const model = runPipeline(usageSpec({ data: { values } }), size);
    const bar = barOf(model, 3);
    expect(bar.bottom - bar.top).toBe(0);
    expect(rowAt(model, (bar.left + bar.right) / 2, model.scene.panels[0]!.y + 5)).toBe(3);
  });

  it("gives no area to a bar outside a zoomed domain", () => {
    const values = [1, 2, 3, 4, 5, 6].map((x) => ({ x, y: 10 }));
    const model = runPipeline(
      {
        data: { values },
        aes: { x: { field: "x" }, y: { field: "y" } },
        layers: [{ geom: "col", params: { width: 0.2 } }],
        scales: { x: { type: "linear", domain: [2.6, 4.4], nice: false } },
      },
      size,
    );
    const panel = model.scene.panels[0]!;
    const rows = new Set<unknown>();
    for (let x = panel.x; x <= panel.x + panel.width; x += 2)
      rows.add(rowAt(model, x, panel.y + 5));
    expect([...rows]).toEqual([2, 3]);
  });

  it("stays inside the panel", () => {
    const model = runPipeline(usageSpec(), size);
    const panel = model.scene.panels[0]!;
    const bar = barOf(model, 0);
    const x = (bar.left + bar.right) / 2;
    expect(rowAt(model, x, panel.y - 1)).toBeUndefined();
    expect(rowAt(model, x, panel.y + panel.height + 1)).toBeUndefined();
  });

  it("does not take a target from another layer", () => {
    const model = runPipeline(
      usageSpec({
        layers: [
          { geom: "col" },
          {
            geom: "point",
            data: { values: [{ day: "Tue", tokens: 80 }] },
          },
        ],
      }),
      size,
    );
    const points = model.scene.batches.find((batch) => batch.kind === "points")!;
    if (points.kind !== "points") throw new Error("expected points");
    const panel = model.scene.panels[0]!;
    const at = { x: panel.x + points.positions[0]!, y: panel.y + points.positions[1]! };
    const layerAt = (y: number) =>
      model.viewport.panelAtOrOnly(at)!.nearest({ x: at.x, y }, { mode: "auto", maxDistance: 24 })
        ?.layerIndex;
    expect(layerAt(at.y)).toBe(1);
    expect(layerAt(at.y + 30)).toBe(0);
  });

  it("keeps bar areas when a sparse line has an unbounded default x-match", () => {
    const model = runPipeline(usageSpec({ layers: [{ geom: "col" }, { geom: "line" }] }), size);
    const inspect = normalizeInteractionConfig({ inspect: true }).inspect!;
    const left = barOf(model, 0);
    const right = barOf(model, 1);
    const panel = model.scene.panels[0]!;
    const at = { x: (left.right + right.left) / 2, y: panel.y + 5 };
    const hit = model.viewport.panelAtOrOnly(at)!.nearest(at, {
      mode: "auto",
      maxDistance: inspect.maxDistance,
      ...(inspect.unboundedAutoX === true && { unboundedAutoX: true }),
    });
    expect(hit).toMatchObject({ layerIndex: 0, mode: "exact" });
  });

  it("leaves tiles, points, and free two-dimensional search as they were", () => {
    const tiles = runPipeline(
      usageSpec({ layers: [{ geom: "tile", params: { width: 0.5 } }] }),
      size,
    );
    const tile = barOf(tiles, 0);
    expect(rowAt(tiles, tile.right + 5, (tile.top + tile.bottom) / 2)).toBeUndefined();

    const bars = runPipeline(usageSpec(), size);
    const bar = barOf(bars, 1);
    expect(rowAt(bars, bar.left + 2, bars.scene.panels[0]!.y + 5, "xy")).toBeUndefined();
  });
});
