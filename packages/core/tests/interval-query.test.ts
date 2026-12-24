import { describe, expect, it, spyOn } from "bun:test";
import { fromAny } from "@total-typescript/shoehorn";

import { runPipeline } from "../src/index.js";
import {
  buildIntervalSelectionFromScene,
  intervalQuerySceneFromModel,
  lineageRowIndexesFromCandidates,
} from "../src/interaction-entry.js";

const columns = {
  x: Array.from({ length: 60 }, (_, i) => i % 20),
  y: Array.from({ length: 60 }, (_, i) => (i * 7) % 31),
  g: Array.from({ length: 60 }, (_, i) => "abc"[Math.floor(i / 20)]!),
};
const position = { x: { field: "x" }, y: { field: "y" } };
const color = { color: { field: "g" } };

describe("the selection of a brush", () => {
  it.each<[string, object, "x" | "xy"]>([
    ["points", { aes: position, layers: [{ geom: "point" }] }, "xy"],
    ["bars of many rows", { aes: { x: { field: "g" } }, layers: [{ geom: "bar" }] }, "xy"],
    ["smooth lines", { aes: { ...position, ...color }, layers: [{ geom: "smooth" }] }, "x"],
    ["a panel", { aes: position, layers: [{ geom: "point" }], facet: { wrap: "g" } }, "x"],
  ])("reads the rows of the marks and no other facts: %s", (_, spec, mode) => {
    const model = runPipeline(fromAny({ data: { columns }, ...spec }), { width: 500, height: 300 });
    const panel = model.viewport.panels.at(-1)!;
    const { x0, y0, x1, y1 } = panel.bounds;
    const pixels = { x0, y0, x1: x0 + (x1 - x0) * 0.6, y1: y0 + (y1 - y0) * 0.8 };
    const lineageKeys = (id: number) => model.lineage.keys(id);
    const marks = panel.query(pixels, mode);
    const rows = [...lineageRowIndexesFromCandidates(marks, lineageKeys)];
    const facts = spyOn(model.candidates, "candidate");
    const event = buildIntervalSelectionFromScene({
      phase: "change",
      mode,
      source: "pointer",
      pixels,
      scene: intervalQuerySceneFromModel(model),
      panelId: panel.id,
      keyForRow: (row) => `row ${row}`,
    });
    expect(rows.length).toBeGreaterThan(5);
    expect(event.keys).toEqual(rows.map((row) => `row ${row}`));
    expect(event.lineageCount).toBe(rows.length);
    expect(facts).not.toHaveBeenCalled();
  });
});
