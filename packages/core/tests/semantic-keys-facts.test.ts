/** The key resolver reads the rows of all marks, but the other facts of only a few of them. */
import { expect, it, spyOn } from "bun:test";

import { aes, gg, type GGBuilder } from "@ggts-sh/spec";

import { runPipeline, type RenderModel } from "../src/index.ts";
import { resolveSemanticKeysForPlot } from "../src/interaction-entry.ts";
import type { SemanticKeysPlotModel } from "../src/semantic-keys-resolve.ts";

const N = 60;
const data = {
  id: Array.from({ length: N }, (_, i) => (i === 41 ? "row 17" : i === 9 ? null : `row ${i}`)),
  x: Array.from({ length: N }, (_, i) => (i * 31) % N),
  y: Array.from({ length: N }, (_, i) => (i * 7) % N),
  g: Array.from({ length: N }, (_, i) => `g${i % 3}`),
};
const xy = () => gg(data, aes({ x: "x", y: "y", color: "g" }));
const charts: Record<string, { plot: GGBuilder; facts: number }> = {
  points: { plot: xy().geomPoint(), facts: 0 },
  lines: { plot: xy().geomLine(), facts: 0 },
  "points and a fit for each group": {
    plot: xy().geomPoint().geomSmooth({ method: "lm" }),
    facts: 3,
  },
  bars: { plot: gg(data, aes({ x: "g" })).geomBar(), facts: 3 },
  boxplots: { plot: gg(data, aes({ x: "g", y: "y" })).geomBoxplot(), facts: 3 },
  "points and a rule without rows": {
    plot: xy().geomPoint().geomRule({ yintercept: 5 }),
    facts: 1,
  },
};

const resolve = (model: SemanticKeysPlotModel, layers: { geom: string }[]) => {
  const { keys, diagnostics } = resolveSemanticKeysForPlot({
    model,
    layers,
    datumKey: "id",
    priorKeys: new Map(),
  });
  return { keys: [...keys], diagnostics };
};
const withFacts = (model: RenderModel): SemanticKeysPlotModel => ({
  candidates: { size: model.candidates.size, candidate: (id) => model.candidates.candidate(id) },
  lineage: model.lineage,
  row: (index, field) => model.row(index, field),
});

for (const [name, { plot, facts }] of Object.entries(charts)) {
  it(`resolves the keys of ${name}`, () => {
    const spec = plot.spec();
    const model = runPipeline(spec, { width: 400, height: 300 });
    const expected = resolve(withFacts(model), spec.layers);
    expect(expected.keys).toHaveLength(N);
    const candidate = spyOn(model.candidates, "candidate");
    expect(resolve(model, spec.layers)).toEqual(expected);
    expect(candidate).toHaveBeenCalledTimes(facts);
    model.dispose();
  });
}
