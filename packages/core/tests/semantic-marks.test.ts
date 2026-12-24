import { describe, expect, it } from "bun:test";

import { aes, gg } from "@ggts-sh/spec";

import { runPipeline } from "../src/pipeline.ts";
import { anchorsOfMarks, collectSemanticMarks } from "../src/semantic-marks.ts";

import "./setup-full-grammar.ts";

const rows = Array.from({ length: 200 }, (_, i) => ({ x: i, y: (i * 7) % 11 }));
const base = () => gg(rows, aes({ x: "x", y: "y" }));
const every = rows.map((_, i) => i);

/** Anchors of a chart in which each row is its own key, and how often a place was read. */
function anchorsOf(plot: ReturnType<typeof base>, selected: readonly number[]) {
  const { scene, candidates } = runPipeline(plot.spec(), { width: 600, height: 400 });
  const marks = collectSemanticMarks(candidates, ({ rowIndex }) =>
    rowIndex === null ? [] : [rowIndex],
  );
  let places = 0;
  const counted = {
    panels: scene.panels,
    get batches() {
      places++;
      return scene.batches;
    },
  };
  return { anchors: anchorsOfMarks(counted, marks, selected), places: () => places, marks };
}
const visible = ({ anchors }: ReturnType<typeof anchorsOf>) =>
  anchors.filter(({ chrome }) => chrome !== "none");

describe("anchors of selected marks", () => {
  it.each([
    ["line", base().geomLine()],
    ["bars", base().geomCol()],
  ])("places one anchor for all selected marks that never show one: %s", (_name, plot) => {
    const { anchors, places, marks } = anchorsOf(plot, every);
    expect(marks.length).toBeGreaterThanOrEqual(rows.length);
    expect(anchors.map(({ chrome }) => chrome)).toEqual(["none"]);
    expect(places()).toBe(1);
  });

  it("keeps the ring of each selected point on a line", () => {
    const selected = [3, 50, 51, 199];
    const points = anchorsOf(base().geomPoint(), selected);
    expect(points.anchors).toHaveLength(selected.length);
    for (const plot of [base().geomLine().geomPoint(), base().geomPoint().geomLine()])
      expect(visible(anchorsOf(plot, selected))).toEqual(points.anchors);
  });

  it("gives no anchor when no mark has a selected key", () => {
    expect(anchorsOf(base().geomLine(), [-1]).anchors).toEqual([]);
    expect(anchorsOf(base().geomLine().geomPoint(), []).anchors).toEqual([]);
  });
});
