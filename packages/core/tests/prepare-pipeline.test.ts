import { describe, expect, it } from "bun:test";
import type { PortableSpec } from "@ggts-sh/spec";
import { fromAny } from "@total-typescript/shoehorn";

import { preparePipeline, runPipeline } from "../src/index.js";

const SIZES = [
  { width: 640, height: 400 },
  { width: 90, height: 60 },
  { width: 640, height: 400 },
];

function countedPlot(facet: boolean) {
  const work = { reads: 0 };
  const values = Array.from({ length: 30 }, (_, i) => ({
    x: i,
    get y() {
      work.reads++;
      return (i * 7) % 11;
    },
    g: `group ${i % 3}`,
  }));
  const spec: PortableSpec = {
    edition: 2026,
    data: { values },
    aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "g" } },
    layers: [{ geom: "point" }, { geom: "smooth" }],
    ...(facet && { facet: { wrap: "g" } }),
  };
  return { spec, work };
}

describe("preparePipeline", () => {
  it.each([false, true])("builds each size without a read of the rows (facets: %p)", (facet) => {
    const { spec, work } = countedPlot(facet);
    const atSize = preparePipeline(spec, {});
    const runIds: number[] = [];
    const warnings: number[] = [];
    for (const size of SIZES) {
      const want = runPipeline(spec, size);
      work.reads = 0;
      const model = atSize(size);
      expect(work.reads).toBe(0);
      expect(model.scene).toEqual(want.scene);
      expect(model.warnings).toEqual(want.warnings);
      expect(model.advisories).toEqual(want.advisories);
      expect(model.guidePlans).toEqual(want.guidePlans);
      expect(model.domains).toEqual(want.domains);
      expect(model.scales.state).toEqual(want.scales.state);
      runIds.push(model.runId);
      warnings.push(model.warnings.length);
      // A chart disposes the model that it replaces. The next size must still have its data.
      model.dispose();
    }
    expect(new Set(runIds).size).toBe(SIZES.length);
    // The small size adds a warning. It must not stay for the next size.
    expect(warnings[1]).toBeGreaterThan(warnings[0]!);
    expect(warnings[2]).toBe(warnings[0]);
  });

  it("gives candidates and rows after an earlier size is disposed", () => {
    const { spec } = countedPlot(false);
    const atSize = preparePipeline(spec, {});
    atSize(SIZES[1]!).dispose();
    const model = atSize(SIZES[0]!);
    const want = runPipeline(spec, SIZES[0]!);
    expect(model.candidates.length).toBe(want.candidates.length);
    expect(model.candidates.nearest(300, 200, { mode: "auto" })?.id).toBe(
      want.candidates.nearest(300, 200, { mode: "auto" })?.id,
    );
    expect(model.row(4)).toEqual(want.row(4));
  });

  it("builds each theme and title without a read of the rows", () => {
    const { spec, work } = countedPlot(true);
    const labs = { color: "Legend title" };
    const atSize = preparePipeline({ ...spec, labs }, {});
    const looks = [
      { labs: { ...labs, title: "Title", subtitle: "Two", caption: "Three", x: "X", y: "Y" } },
      { labs, theme: "dark" as const },
      { labs, theme: { name: "sparkline" as const, titleSize: 30 } },
      { labs },
    ];
    for (const look of looks) {
      const want = runPipeline({ ...spec, ...look }, SIZES[0]!);
      work.reads = 0;
      const model = atSize(SIZES[0]!, look);
      expect(work.reads).toBe(0);
      expect(model.scene).toEqual(want.scene);
      expect(model.warnings).toEqual(want.warnings);
      expect(model.advisories).toEqual(want.advisories);
      expect(model.guidePlans).toEqual(want.guidePlans);
    }
    expect(() => atSize(SIZES[0]!, fromAny({ theme: "no such theme" }))).toThrow("no such theme");
  });
});
