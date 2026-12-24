import { describe, expect, it } from "bun:test";

import { fromAny } from "@total-typescript/shoehorn";

import { runPipeline } from "../src/index.js";
import { resolveInspection } from "../src/inspection-resolver.js";
import {
  buildLegendEntryKeyIndexForPlot,
  createLegendMarkPreview,
  type InteractiveLegendEntry,
} from "../src/interaction-entry.js";
import {
  buildInteractiveLegendEntries,
  legendIdentityKey,
  samePropertyKeySet,
  type LegendEntryIdentity,
} from "../src/legend-focus.js";
import { resolveSemanticKeysForPlot } from "../src/semantic-keys-resolve.js";

/** One step per list. Each list holds the keys of the rows of that step. */
function previewOf(steps: readonly (readonly string[])[]) {
  const entries = steps.map((_, entryIndex) => ({
    legend: { type: "steps", scale: "color" },
    identity: { scale: "color", entryIndex },
  })) as unknown as InteractiveLegendEntry[];
  const index = new Map(
    entries.map(({ identity }, i) => [legendIdentityKey(identity), steps[i]!] as const),
  );
  const preview = createLegendMarkPreview();
  return (sourceKeys: readonly string[]) =>
    preview({ focus: { sourceKeys, key: null } } as never, entries, () => index)?.entryIndex ??
    null;
}

describe("createLegendMarkPreview", () => {
  it("finds the step of a mark", () => {
    const step = previewOf([["a", "b"], ["c"]]);
    expect(step(["b"])).toBe(0);
    expect(step(["c", "not in a step"])).toBe(1);
    expect(step(["b", "c"])).toBeNull();
    expect(step(["not in a step"])).toBeNull();
    expect(step([])).toBeNull();
  });

  it("finds a step that shares a row with another step only for all of its rows", () => {
    const step = previewOf([["a", "b"], ["b", "c"], ["d"], ["d"]]);
    expect(step(["a", "b"])).toBe(0);
    expect(step(["b", "c"])).toBe(1);
    expect(step(["b"])).toBeNull();
    expect(step(["a", "b", "c"])).toBeNull();
    expect(step(["d"])).toBeNull();
  });

  it("does not ask for the index of all rows without a stepped legend", () => {
    const entries = [
      { legend: { type: "discrete", scale: "color" }, identity: { scale: "color", entryIndex: 0 } },
    ] as unknown as InteractiveLegendEntry[];
    let reads = 0;
    const index = () => {
      reads++;
      return new Map([["color:0", ["a"]]]);
    };
    const inspection = { focus: { sourceKeys: ["a"], key: null } } as never;
    expect(createLegendMarkPreview()(inspection, entries, index)).toBeNull();
    expect(reads).toBe(0);
  });

  it("reads the rows of a mark one time", () => {
    const step = previewOf([["a", "b", "c"]]);
    let reads = 0;
    const keys = new Proxy(["a", "b"], {
      get(target, name, receiver) {
        if (name === "0") reads++;
        return Reflect.get(target, name, receiver) as unknown;
      },
    });
    expect(step(keys)).toBe(0);
    expect(reads).toBe(1);
  });
});

describe("a mark on a chart with a stepped legend", () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({
    id: `row ${i}`,
    x: i,
    y: (i * 7) % 40,
    v: i % 9 === 4 ? null : (i * 13) % 40,
    w: (i * 3) % 40,
  }));
  // Values above 30, and missing values, have no step.
  const color = { type: "binned", breaks: [0, 10, 20, 30] };
  const own = (field: string) => ({ aes: { color: { field } } });

  /** The previews of all marks, those that the index of all rows gives, and its reads. */
  function previews(layers: object[], id = (row: { id: string }) => row.id) {
    const spec = {
      data: { values: rows },
      aes: { x: { field: "x" }, y: { field: "y" } },
      layers: layers.map((layer) => ({ geom: "point", ...layer })),
      scales: { color },
    };
    const model = runPipeline(fromAny(spec), { width: 400, height: 300 });
    const { keys } = resolveSemanticKeysForPlot({
      model,
      layers: fromAny(spec.layers),
      datumKey: fromAny(id),
      priorKeys: new Map(),
    });
    const keyAt = (row: number) => keys.get(row) ?? null;
    const index = buildLegendEntryKeyIndexForPlot({ model, semanticKey: keyAt });
    const entries = buildInteractiveLegendEntries(model.scene.legends);
    let reads = 0;
    const counted = () => {
      reads++;
      return index;
    };
    const name = (identity: LegendEntryIdentity | null) => identity && legendIdentityKey(identity);
    const [direct, byIndex] = [createLegendMarkPreview(), createLegendMarkPreview()];
    const found: (string | null)[] = [];
    const expected: (string | null)[] = [];
    for (let mark = 0; mark < model.candidates.size; mark++) {
      const seed = model.candidates.candidate(mark)!;
      const input = { model, seed, mode: "exact", state: "transient", source: "pointer" } as const;
      const inspection = resolveInspection({ ...input, keyOf: (_, row) => keyAt(row) });
      found.push(name(direct(inspection, entries, counted, model)));
      expected.push(name(byIndex(inspection, entries, () => index)));
    }
    return { found, expected, reads };
  }

  it.each<[string, Parameters<typeof previews>]>([
    ["one layer", [[own("v")]]],
    ["two layers with the same field", [[own("v"), { ...own("v"), geom: "line" }]]],
    ["rows with equal keys", [[own("v")], ({ id }) => (id === "row 3" ? "row 2" : id)]],
  ])("reads the step from its row: %s", (_, input) => {
    const { found, expected, reads } = previews(...input);
    expect(found).toEqual(expected);
    expect(new Set(found).size).toBe(4);
    expect(reads).toBe(0);
  });

  it("asks the index of all rows only for a row with two steps", () => {
    const { found, expected, reads } = previews([own("v"), own("w")]);
    const step = (value: number | null) =>
      value === null || value > 30 ? undefined : Math.min(2, Math.floor(value / 10));
    const agree = rows.filter(({ v, w }) => step(w) === undefined || step(w) === step(v));
    expect(found).toEqual(expected);
    expect(agree.length).toBeGreaterThan(10);
    expect(reads).toBeLessThanOrEqual(2 * rows.length - agree.length);
  });

  it("asks the index of all rows for an inspection of an earlier drawing", () => {
    const draw = (v: number) => {
      const values = [{ id: "a", x: 1, y: 1, v }];
      const spec = { data: { values }, layers: [{ geom: "point" }], scales: { color } };
      const aes = { x: { field: "x" }, y: { field: "y" }, color: { field: "v" } };
      const model = runPipeline(fromAny({ ...spec, aes }), { width: 400, height: 300 });
      const index = buildLegendEntryKeyIndexForPlot({ model, semanticKey: () => "a" });
      return { model, index, entries: buildInteractiveLegendEntries(model.scene.legends) };
    };
    const [before, after] = [draw(2), draw(25)];
    const inspection = resolveInspection({
      model: before.model,
      seed: before.model.candidates.candidate(0)!,
      mode: "exact",
      state: "pinned",
      source: "pointer",
      keyOf: () => "a",
    });
    const step = ({ entries, index, model }: typeof before) =>
      createLegendMarkPreview()(inspection, entries, () => index, model)?.entryIndex;
    const byIndex = createLegendMarkPreview()(inspection, after.entries, () => after.index);
    expect(step(before)).not.toBe(byIndex?.entryIndex);
    expect(step(after)).toBe(byIndex!.entryIndex);
  });

  it.each<[string, object[]]>([
    ["a layer without the legend", [own("v"), {}]],
    ["a constant", [own("v"), { aes: { color: { value: 12, scale: true } } }]],
  ])("asks the index of all rows: %s", (_, layers) => {
    const { found, expected, reads } = previews(layers);
    expect(found).toEqual(expected);
    expect(reads).toBeGreaterThan(0);
  });
});

describe("samePropertyKeySet", () => {
  it("does not read the keys when both sides are the same array", () => {
    let reads = 0;
    const keys = new Proxy(["a", "b"], {
      get(target, name, receiver) {
        reads++;
        return Reflect.get(target, name, receiver) as unknown;
      },
    });
    expect(samePropertyKeySet(keys, keys)).toBe(true);
    expect(reads).toBe(0);
  });
});
