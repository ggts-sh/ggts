/**
 * Count and summary group on forward(raw) and show inverse(forward(raw)). For many
 * doubles the shown value is not the raw cell, so lineage keys use the grouped value.
 */
import { describe, expect, it } from "bun:test";

import { aes, gg, normalize, scaleXBinned, scaleXContinuous } from "@ggts-sh/spec";

import { buildCandidateIdentityIndex } from "../../src/pipeline/candidate-construction/identity-index.ts";
import { filterRepresentedSourceRows } from "../../src/pipeline/candidate-construction/represented-rows.ts";
import { preparePanels } from "../../src/pipeline/prepare-panels.ts";
import { runPipeline } from "../../src/pipeline.ts";
import { bandKey } from "../../src/scales/train.ts";
import { size } from "./fixtures.ts";

const LEVELS = 40;
const x = Array.from({ length: LEVELS * 3 }, (_, row) => 1 + (row % LEVELS));
const y = x.map((_, row) => row % 7);
const panel = x.map((_, row) => (row < LEVELS ? "a" : "b"));

function rowsAt(level: number, keep: (row: number) => boolean = () => true): number[] {
  return x.flatMap((value, row) => (value === level && keep(row) ? [row] : []));
}

describe("aggregate lineage on a transformed x scale", () => {
  for (const transform of ["log10", "sqrt"] as const) {
    const scale = scaleXContinuous({ transform });
    const bars = gg({ x }, aes({ x: "x" }))
      .geomBar()
      .scales(scale)
      .spec();

    it(`count marks keep every source row under ${transform}`, () => {
      const { candidates, lineage } = runPipeline(bars, size);
      expect(candidates.size).toBe(LEVELS);
      for (let id = 0; id < candidates.size; id++) {
        const mark = candidates.candidate(id)!;
        const rows = lineage.keys(mark.lineage).map(Number);
        expect(rows.toSorted((a, b) => a - b)).toEqual(rowsAt(Math.round(Number(mark.xValue))));
      }
    });

    it(`summary marks keep the source rows of their panel under ${transform}`, () => {
      const spec = gg({ x, y, panel }, aes({ x: "x", y: "y" }))
        .geomPointrange({ stat: "summary" })
        .facet({ wrap: "panel" })
        .scales(scale)
        .spec();
      const { candidates, lineage, scene } = runPipeline(spec, size);
      expect(candidates.size).toBeGreaterThanOrEqual(LEVELS * 2);
      for (let id = 0; id < candidates.size; id++) {
        const mark = candidates.candidate(id)!;
        const first = mark.panelId === scene.panels[0]!.id;
        const rows = lineage.keys(mark.lineage).map(Number);
        expect(rows.toSorted((a, b) => a - b)).toEqual(
          rowsAt(Math.round(Number(mark.xValue)), (row) => row < LEVELS === first),
        );
      }
    });

    it(`indexes every ${transform} mark so that none scans its whole group`, () => {
      const { panelFrames, facetPanels } = preparePanels(normalize(bars), size, [], []);
      const index = buildCandidateIdentityIndex(panelFrames, facetPanels);
      const frame = panelFrames[0]![0]!;
      expect(frame.n).toBe(LEVELS);
      for (const grouped of frame.xNumeric!) {
        expect(index.sourceRowsByGroupX.has(`0:0:0:${bandKey(grouped)}`)).toBe(true);
      }
    });
  }

  for (const [name, scale] of [
    ["log10", scaleXContinuous({ transform: "log10" })],
    ["binned", scaleXBinned({ breaks: [0, 10, 20, 50] })],
  ] as const) {
    it(`finds the same rows with and without the index on a ${name} scale`, () => {
      const spec = gg({ x }, aes({ x: "x" }))
        .geomBar()
        .scales(scale)
        .spec();
      const { panelFrames, facetPanels } = preparePanels(normalize(spec), size, [], []);
      const frame = panelFrames[0]![0]!;
      const { sourceRowsByGroupX } = buildCandidateIdentityIndex(panelFrames, facetPanels);
      const baseRows = x.map((_, row) => row);
      for (let frameRow = 0; frameRow < frame.n; frameRow++) {
        const input = { frame, table: frame.table, frameRow, baseRows };
        const scanned = filterRepresentedSourceRows(input);
        expect(scanned.length).toBeGreaterThan(0);
        expect(scanned).toEqual(
          filterRepresentedSourceRows({
            ...input,
            panelIndex: 0,
            layerIndex: 0,
            sourceRowsByGroupX,
          }),
        );
      }
    });
  }

  it("keeps marks apart when they show the same x value", () => {
    // log10 separates these neighbours, but both logarithms go back to the second one.
    const spec = gg({ x: [0.52, 0.5200000000000001] }, aes({ x: "x" }))
      .geomBar()
      .scales(scaleXContinuous({ transform: "log10" }))
      .spec();
    const { candidates, lineage } = runPipeline(spec, size);
    const rows = Array.from({ length: candidates.size }, (_, id) =>
      lineage.keys(candidates.candidate(id)!.lineage).map(Number),
    );
    expect(rows).toEqual([[0], [1]]);
  });

  it("leaves rows outside the log10 domain out of every mark", () => {
    const spec = gg({ x: [0, 3, 3, 7] }, aes({ x: "x" }))
      .geomBar()
      .scales(scaleXContinuous({ transform: "log10" }))
      .spec();
    const { candidates, lineage } = runPipeline(spec, size);
    const rows = Array.from({ length: candidates.size }, (_, id) =>
      lineage.keys(candidates.candidate(id)!.lineage).map(Number),
    );
    expect(rows.map((members) => members.toSorted((a, b) => a - b))).toEqual([[1, 2], [3]]);
  });
});
