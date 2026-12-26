import { describe, expect, it } from "bun:test";
import type { SpecInput } from "@ggts-sh/spec";

import { runPipeline } from "../src/index.js";
import { resolveInspection } from "../src/inspection-resolver.js";
import {
  buildLegendEntryKeyIndexForPlot,
  createLegendEntryKeyIndex,
  createLegendMarkPreview,
  type InteractiveLegendEntry,
  type PlotInspectionChange,
} from "../src/interaction-entry.js";
import {
  buildInteractiveLegendEntries,
  samePropertyKeySet,
  type LegendEntryIdentity,
} from "../src/legend-focus.js";
import type { SceneDiscreteLegend, SceneStepsLegend } from "../src/scene.js";
import { resolveSemanticKeysForPlot } from "../src/semantic-keys-resolve.js";
import type { CellValue } from "../src/table.js";

function identityName(identity: LegendEntryIdentity | null): string | null {
  return identity === null ? null : `${identity.scale}:${identity.entryIndex}`;
}

function makeStepsLegend(count: number): SceneStepsLegend {
  return {
    type: "steps",
    scale: "color",
    title: "Score",
    x: 0,
    y: 0,
    width: 60,
    height: count * 24,
    direction: "vertical",
    stepWidth: 12,
    stepHeight: 24,
    entries: Array.from({ length: count }, (_, index) => ({
      value: index * 10,
      lower: index * 10,
      upper: (index + 1) * 10,
      upperInclusive: index === count - 1,
      label: `${index * 10}–${(index + 1) * 10}`,
      color: "#000",
      y: index * 24,
    })),
  };
}

function makeInspection(
  sourceKeys: readonly string[],
): PlotInspectionChange<Record<string, CellValue>, PropertyKey> {
  return {
    type: "inspect",
    phase: "change",
    state: "transient",
    source: "pointer",
    mode: "exact",
    panelId: null,
    axisLabels: { x: "0", y: "0" },
    focus: {
      key: null,
      row: null,
      sourceKeys,
      lineageCount: sourceKeys.length,
      layerIndex: 0,
      panelId: null,
      fields: [],
      anchor: { x: 0, y: 0 },
    },
    members: [
      {
        key: null,
        row: null,
        sourceKeys,
        lineageCount: sourceKeys.length,
        layerIndex: 0,
        panelId: null,
        fields: [],
        anchor: { x: 0, y: 0 },
      },
    ],
  };
}

/** One step per list. Each list holds the keys of the rows of that step. */
function previewOf(steps: readonly (readonly string[])[]) {
  const entries: InteractiveLegendEntry[] = buildInteractiveLegendEntries([
    makeStepsLegend(steps.length),
  ]);
  const index = createLegendEntryKeyIndex(entries.map(({ identity }, i) => [identity, steps[i]!]));
  const preview = createLegendMarkPreview();
  return (sourceKeys: readonly string[]) =>
    preview(makeInspection(sourceKeys), entries, () => index)?.entryIndex ?? null;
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
    const discrete: SceneDiscreteLegend = {
      type: "discrete",
      scale: "color",
      title: "Group",
      x: 0,
      y: 0,
      width: 60,
      height: 24,
      swatchSize: 10,
      entries: [{ value: "a", label: "a", color: "#000", y: 0 }],
    };
    const entries = buildInteractiveLegendEntries([discrete]);
    let reads = 0;
    const index = () => {
      reads++;
      return createLegendEntryKeyIndex([[{ scale: "color", entryIndex: 0 }, ["a"]]]);
    };
    expect(createLegendMarkPreview()(makeInspection(["a"]), entries, index)).toBeNull();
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
  const color = { type: "binned" as const, breaks: [0, 10, 20, 30] };
  const own = (field: string) => ({ aes: { color: { field } } });

  function previews(
    layers: NonNullable<SpecInput["layers"]>,
    id: string | ((row: Record<string, CellValue>, index: number) => PropertyKey) = (row) =>
      String(row.id),
  ) {
    const spec: SpecInput = {
      data: { values: rows },
      aes: { x: { field: "x" }, y: { field: "y" } },
      layers,
      scales: { color },
    };
    const model = runPipeline(spec, { width: 400, height: 300 });
    const { keys } = resolveSemanticKeysForPlot({
      model,
      layers: spec.layers,
      datumKey: id,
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
    const [direct, byIndex] = [createLegendMarkPreview(), createLegendMarkPreview()];
    const found: (string | null)[] = [];
    const expected: (string | null)[] = [];
    for (let mark = 0; mark < model.candidates.size; mark++) {
      const seed = model.candidates.candidate(mark)!;
      const input = { model, seed, mode: "exact", state: "transient", source: "pointer" } as const;
      const inspection = resolveInspection({ ...input, keyOf: (_, row) => keyAt(row) });
      found.push(identityName(direct(inspection, entries, counted, model)));
      expected.push(identityName(byIndex(inspection, entries, () => index)));
    }
    return { found, expected, reads };
  }

  it("reads the step from its row for one layer, two layers, and duplicate keys", () => {
    for (const [layers, keyFn] of [
      [[{ geom: "point" as const, ...own("v") }], undefined],
      [
        [
          { geom: "point" as const, ...own("v") },
          { geom: "line" as const, ...own("v") },
        ],
        undefined,
      ],
      [
        [{ geom: "point" as const, ...own("v") }],
        (row: Record<string, CellValue>) => (row.id === "row 3" ? "row 2" : String(row.id)),
      ],
    ] as const) {
      const { found, expected, reads } = previews(layers, keyFn);
      expect(found).toEqual(expected);
      expect(new Set(found).size).toBe(4);
      expect(reads).toBe(0);
    }
  });

  it("asks the index of all rows only for a row with two steps", () => {
    const { found, expected, reads } = previews([
      { geom: "point", ...own("v") },
      { geom: "point", ...own("w") },
    ]);
    const step = (value: number | null) =>
      value === null || value > 30 ? undefined : Math.min(2, Math.floor(value / 10));
    const agree = rows.filter(({ v, w }) => step(w) === undefined || step(w) === step(v));
    expect(found).toEqual(expected);
    expect(agree.length).toBeGreaterThan(10);
    expect(reads).toBeLessThanOrEqual(2 * rows.length - agree.length);
  });

  it("uses explicit datum runId to fall back to the index for an earlier drawing", () => {
    const draw = (v: number) => {
      const values = [{ id: "a", x: 1, y: 1, v }];
      const spec: SpecInput = {
        data: { values },
        aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "v" } },
        layers: [{ geom: "point" }],
        scales: { color },
      };
      const model = runPipeline(spec, { width: 400, height: 300 });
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
    expect(inspection.focus.runId).toBe(before.model.runId);
    const step = ({ entries, index, model }: typeof before) =>
      createLegendMarkPreview()(inspection, entries, () => index, model)?.entryIndex;
    const byIndex = createLegendMarkPreview()(inspection, after.entries, () => after.index);
    expect(step(before)).not.toBe(byIndex?.entryIndex);
    expect(step(after)).toBe(byIndex!.entryIndex);
  });

  it("asks the index of all rows when a layer omits the legend or uses a constant", () => {
    for (const layers of [
      [{ geom: "point" as const, ...own("v") }, { geom: "point" as const }],
      [
        { geom: "point" as const, ...own("v") },
        { geom: "point" as const, aes: { color: { value: 12, scale: true as const } } },
      ],
    ]) {
      const { found, expected, reads } = previews(layers);
      expect(found).toEqual(expected);
      expect(reads).toBeGreaterThan(0);
    }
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
