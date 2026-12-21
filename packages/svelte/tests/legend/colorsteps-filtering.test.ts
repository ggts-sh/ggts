import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import { buildInteractionMasks, runPipeline } from "@ggts-sh/core";
import { iterateCandidates } from "@ggts-sh/core/interaction";
import { aes, gg } from "@ggts-sh/spec";

import type { LegendFilterEvent, LegendFocusEvent } from "../../src/lib/index.js";
import {
  createLegendFilterState,
  type LegendFilterState,
} from "../../src/lib/legend/filter-state.svelte.js";
import { buildLegendEntryKeyIndexForPlot } from "../../src/lib/legend/entry-key-index.js";
import { buildInteractiveLegendEntries, keysForLegendEntry } from "../../src/lib/legend/focus.js";
import { withFlushedEffectRoot } from "../helpers/effect-root.svelte.js";
import { modelFor } from "../helpers/model.js";
import { render } from "../helpers/render.js";
import { until } from "../helpers/until.js";
import Bin2dColorstepsPlot from "../fixtures/Bin2dColorstepsPlot.svelte";
import "../../src/lib/host-init.js";

function parseArray<T>(value: string | undefined): T[] {
  const parsed: unknown = JSON.parse(value ?? "[]");
  if (!Array.isArray(parsed)) throw new TypeError("Expected a JSON array");
  return parsed as T[];
}

function legendTarget(container: HTMLElement, scope: string, label: string): HTMLButtonElement {
  const target = [
    ...container.querySelectorAll<HTMLButtonElement>(`${scope} .gg-legend-target`),
  ].find((candidate) => candidate.getAttribute("aria-label")?.includes(label) === true);
  if (target === undefined) throw new Error(`Missing legend target for ${label}`);
  return target;
}

function filterClick(input: HTMLInputElement): void {
  input.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse" }));
  input.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
}

function clickEvent(): MouseEvent {
  return new MouseEvent("click", { bubbles: true, detail: 1 });
}

describe("GeomBin2d colorsteps focus and stat filters", () => {
  function bin2dDataset(container: HTMLElement): DOMStringMap {
    return container.querySelector<HTMLElement>("[data-bin2d-colorsteps]")!.dataset;
  }

  it("focuses computed bin lineage and filters by stat-sourced bins", async () => {
    const { container } = render(Bin2dColorstepsPlot, {});
    await until(
      () =>
        container.querySelectorAll(".gg-legend-target").length === 3 &&
        container.querySelectorAll(".gg-legend-filters input").length === 3,
    );
    expect(bin2dDataset(container).candidates).toBe("3");

    legendTarget(container, "", "2–3").dispatchEvent(clickEvent());
    await until(() =>
      parseArray<LegendFocusEvent>(bin2dDataset(container).focusEvents).some(
        (event) => event.phase === "change" && event.state === "committed" && event.value === 2,
      ),
    );
    const focus = parseArray<LegendFocusEvent<string>>(bin2dDataset(container).focusEvents).find(
      (event): event is Extract<LegendFocusEvent<string>, { phase: "change" }> =>
        event.phase === "change" && event.state === "committed" && event.value === 2,
    );
    if (focus === undefined) throw new Error("missing committed bin focus");
    expect(focus).toMatchObject({ scale: "fill", value: 2 });
    expect(new Set(focus.keys)).toEqual(new Set(["a", "b", "c", "d", "e", "f"]));

    const hide = container.querySelector<HTMLInputElement>("input[aria-label='Show 2–3']")!;
    filterClick(hide);
    await until(() => bin2dDataset(container).candidates === "2");
    const filter = parseArray<LegendFilterEvent>(bin2dDataset(container).filterEvents).at(-1);
    expect(filter).toEqual({
      type: "legend-filter",
      phase: "change",
      source: "pointer",
      clause: {
        scale: "fill",
        field: "count",
        source: "stat",
        values: [],
        bins: [{ lower: 2, upper: 3, upperInclusive: false }],
        mode: "exclude",
      },
    });
  });
});

describe("binned colorsteps filters across geoms", () => {
  const breaks = [0, 10, 20];
  const range = ["#111111", "#eeeeee"];
  const polygon = (x: number): string =>
    JSON.stringify({
      type: "Polygon",
      coordinates: [
        [
          [x, 0],
          [x + 1, 0],
          [x + 0.5, 1],
          [x, 0],
        ],
      ],
    });

  const variants = [
    {
      name: "GeomPoint",
      expectedCandidates: 2,
      expectedKey: "a",
      spec: gg(
        [
          { id: "a", x: 1, y: 1, score: 5 },
          { id: "b", x: 2, y: 2, score: 15 },
        ],
        aes({ x: "x", y: "y", fill: "score" }),
      )
        .geomPoint()
        .scaleFillBinned({ breaks, range })
        .spec(),
    },
    {
      name: "GeomTile",
      expectedCandidates: 2,
      expectedKey: "a",
      spec: gg(
        [
          { id: "a", x: "A", y: "low", score: 5 },
          { id: "b", x: "B", y: "low", score: 15 },
        ],
        aes({ x: "x", y: "y", fill: "score" }),
      )
        .geomTile()
        .scaleFillBinned({ breaks, range })
        .spec(),
    },
    {
      name: "GeomSf",
      expectedCandidates: 6,
      expectedKey: "a",
      spec: gg(
        [
          { id: "a", geometry: polygon(0), score: 5 },
          { id: "b", geometry: polygon(2), score: 15 },
        ],
        aes({ fill: "score" }),
      )
        .geomSf()
        .scaleFillBinned({ breaks, range })
        .spec(),
    },
    {
      name: "GeomMap",
      expectedCandidates: 6,
      expectedKey: "north",
      spec: gg(
        [
          { id: "north", score: 5 },
          { id: "south", score: 15 },
        ],
        aes({ map_id: "id", fill: "score" }),
      )
        .geomMap({
          map: {
            values: [
              { x: 0, y: 0, zone: "north" },
              { x: 1, y: 0, zone: "north" },
              { x: 0.5, y: 1, zone: "north" },
              { x: 2, y: 0, zone: "south" },
              { x: 3, y: 0, zone: "south" },
              { x: 2.5, y: 1, zone: "south" },
            ],
          },
          mapId: "zone",
        })
        .scaleFillBinned({ breaks, range })
        .spec(),
    },
  ];

  for (const variant of variants) {
    it(`filters ${variant.name} rows by bin membership`, () => {
      const model = modelFor(variant.spec);
      expect(model.scene.legends.find((legend) => legend.type === "steps")).toBeDefined();
      const interactiveEntries = buildInteractiveLegendEntries(model.scene.legends);
      expect(interactiveEntries).toHaveLength(2);
      expect(model.candidates.size).toBe(variant.expectedCandidates);
      const keyForRow = (rowIndex: number): PropertyKey | null =>
        (model.row(rowIndex)?.id as PropertyKey | undefined) ?? null;
      const keyIndex = buildLegendEntryKeyIndexForPlot({ model, semanticKey: keyForRow });
      const lowerFocus = interactiveEntries.find((entry) => entry.entry.value === 0)!;
      const emphasis = keysForLegendEntry(keyIndex, lowerFocus.identity);
      expect(emphasis).toEqual([variant.expectedKey]);
      const semanticCandidates = [...iterateCandidates(model.candidates)].map((candidate) => ({
        ...candidate,
        keys: [...model.lineage.keys(candidate.lineage)]
          .map((rowIndex) => keyForRow(rowIndex))
          .filter((key) => key !== null),
      }));
      const masks = buildInteractionMasks(model.scene.batches, emphasis, semanticCandidates);
      expect(masks.reduce((count, mask) => count + (mask?.focusedCount ?? 0), 0)).toBe(1);
      expect(masks.some((mask) => mask !== null && mask.focusedCount < mask.primitiveCount)).toBe(
        true,
      );

      const { value: state, destroy } = withFlushedEffectRoot(() => {
        let controller!: LegendFilterState;
        controller = createLegendFilterState({
          effectiveSpec: () => variant.spec,
          legendFilterProp: () => true,
          onlegendfilter: () => {},
          oninteraction: () => {},
          announce: () => {},
          model: () => model,
          catalogEntries: () => controller.computeEntries(model),
        });
        return controller;
      });

      const entries = state.computeEntries(model);
      expect(entries).toHaveLength(2);
      expect(entries.every((entry) => entry.field === "score")).toBe(true);
      const lower = entries.find(
        (entry) => entry.legend.type === "steps" && entry.entry.value === 0,
      )!;
      expect(lower).toBeDefined();
      state.toggle(lower, clickEvent());
      flushSync();
      expect(state.filters).toEqual([
        {
          scale: "fill",
          field: "score",
          values: [],
          bins: [{ lower: 0, upper: 10, upperInclusive: false }],
          mode: "exclude",
        },
      ]);

      const filtered = runPipeline(variant.spec, {
        width: 360,
        height: 260,
        rowFilters: state.filters,
      });
      expect(filtered.candidates.size).toBe(variant.expectedCandidates / 2);
      filtered.dispose();
      model.dispose();
      destroy();
    });
  }

  it("keeps colorsteps with a scaled constant non-filterable", () => {
    const spec = gg(
      [
        { id: "a", x: 1, y: 1, score: 5 },
        { id: "b", x: 2, y: 2, score: 15 },
      ],
      aes({ x: "x", y: "y" }),
    )
      .geomPoint({ aes: { fill: "score" } })
      .geomPoint({ aes: { fill: { value: 5, scale: true } } })
      .scaleFillBinned({ breaks, range })
      .spec();
    const model = modelFor(spec);
    const { value: state, destroy } = withFlushedEffectRoot(() =>
      createLegendFilterState({
        effectiveSpec: () => spec,
        legendFilterProp: () => true,
        onlegendfilter: () => {},
        oninteraction: () => {},
        announce: () => {},
        model: () => model,
        catalogEntries: () => [],
      }),
    );

    expect(state.computeEntries(model)).toEqual([]);

    model.dispose();
    destroy();
  });

  it("uses include mode bins and leaves discrete clauses unchanged", () => {
    const spec = gg(
      [
        { id: "a", x: 1, y: 1, score: 5 },
        { id: "b", x: 2, y: 2, score: 15 },
      ],
      aes({ x: "x", y: "y", fill: "score" }),
    )
      .geomPoint()
      .scaleFillBinned({ breaks, range })
      .spec();
    const model = modelFor(spec);
    const { value: state, destroy } = withFlushedEffectRoot(() => {
      let controller!: LegendFilterState;
      controller = createLegendFilterState({
        effectiveSpec: () => spec,
        legendFilterProp: () => ({ mode: "include" as const }),
        onlegendfilter: () => {},
        oninteraction: () => {},
        announce: () => {},
        model: () => model,
        catalogEntries: () => controller.computeEntries(model),
      });
      return controller;
    });

    const lower = state
      .computeEntries(model)
      .find((entry) => entry.legend.type === "steps" && entry.entry.value === 0)!;
    state.toggle(lower, clickEvent());
    flushSync();
    // Include stores shown bins: toggling 0–10 leaves only 10–20 shown.
    expect(state.filters).toEqual([
      {
        scale: "fill",
        field: "score",
        values: [],
        bins: [{ lower: 10, upper: 20, upperInclusive: true }],
        mode: "include",
      },
    ]);
    const entries = state.computeEntries(model);
    expect(entries.find((entry) => entry.entry.value === 0)?.visible).toBe(false);
    expect(entries.find((entry) => entry.entry.value === 10)?.visible).toBe(true);
    model.dispose();
    destroy();
  });
});
