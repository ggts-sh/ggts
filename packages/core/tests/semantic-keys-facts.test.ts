/** The key resolver reads the rows of all marks, but the other facts of only a few of them. */
import { expect, it, spyOn } from "bun:test";

import { aes, gg, type GGBuilder } from "@ggts-sh/spec";

import { runPipeline, type RenderModel } from "../src/index.ts";
import { resolveSemanticKeysForPlot } from "../src/interaction-entry.ts";
import {
  INTERACTION_DIAGNOSTIC_CATALOG,
  type InteractionDiagnostic,
} from "../src/interaction-diagnostics.ts";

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

const resolve = (model: RenderModel, layers: { geom: string }[]) => {
  const { keys, diagnostics } = resolveSemanticKeysForPlot({
    model,
    layers,
    datumKey: "id",
    priorKeys: new Map(),
  });
  return { keys: [...keys], diagnostics };
};

/** Reference resolver that reads full candidate facts for every mark. */
function resolveViaFacts(model: RenderModel) {
  const sourceRows = new Set<number>();
  const diagnostics: InteractionDiagnostic[] = [];
  const lineageEmpty = new Map<number, boolean>();
  for (let id = 0; id < model.candidates.size; id++) {
    const candidate = model.candidates.candidate(id);
    if (candidate === null) continue;
    if (candidate.rowIndex !== null) sourceRows.add(candidate.rowIndex);
    let empty = lineageEmpty.get(candidate.lineage);
    if (empty === undefined) {
      empty = true;
      for (const rowIndex of model.lineage.keys(candidate.lineage)) {
        empty = false;
        sourceRows.add(rowIndex);
      }
      lineageEmpty.set(candidate.lineage, empty);
    }
    if (candidate.rowIndex === null && empty) {
      diagnostics.push({
        ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_MISSING_LINEAGE,
        actual: { layerIndex: candidate.layerIndex, candidateId: candidate.id },
      });
    }
  }
  const keys = new Map<number, PropertyKey | null>();
  const owners = new Map<PropertyKey, number>();
  for (const rowIndex of sourceRows) {
    const value = model.row(rowIndex, "id")?.["id"];
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "symbol") {
      keys.set(rowIndex, null);
      diagnostics.push({
        ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_INVALID_KEY,
        actual: value,
      });
      continue;
    }
    const prior = owners.get(value);
    if (prior !== undefined && prior !== rowIndex) {
      keys.set(prior, null);
      keys.set(rowIndex, null);
      diagnostics.push({
        ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_DUPLICATE_KEY,
        actual: value,
      });
    } else {
      owners.set(value, rowIndex);
      keys.set(rowIndex, value);
    }
  }
  return { keys: [...keys], diagnostics };
}

for (const [name, { plot, facts }] of Object.entries(charts)) {
  it(`resolves the keys of ${name}`, () => {
    const spec = plot.spec();
    const model = runPipeline(spec, { width: 400, height: 300 });
    const expected = resolveViaFacts(model);
    expect(expected.keys).toHaveLength(N);
    const candidate = spyOn(model.candidates, "candidate");
    expect(resolve(model, spec.layers)).toEqual(expected);
    expect(candidate).toHaveBeenCalledTimes(facts);
    model.dispose();
  });
}
