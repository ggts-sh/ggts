import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import { buildInteractionMasks, runPipeline } from "@ggts-sh/core";
import { iterateCandidates } from "@ggts-sh/core/interaction";
import { aes, gg } from "@ggts-sh/spec";

import type {
  LegendFilterEvent,
  LegendFocusEvent,
  PlotDiagnostic,
  PortableSpec,
} from "../../src/lib/index.js";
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
import ColorbarColorstepsDiagnosticPlot from "../fixtures/ColorbarColorstepsDiagnosticPlot.svelte";
import ColorstepsInteractionPlot from "../fixtures/ColorstepsInteractionPlot.svelte";
import LinkedColorstepsFocusPlot from "../fixtures/LinkedColorstepsFocusPlot.svelte";
import "../../src/lib/host-init.js";

function parseArray<T>(value: string | undefined): T[] {
  const parsed: unknown = JSON.parse(value ?? "[]");
  if (!Array.isArray(parsed)) throw new TypeError("Expected a JSON array");
  return parsed as T[];
}

function interactionDataset(container: HTMLElement): DOMStringMap {
  return container.querySelector<HTMLElement>("[data-colorsteps-interaction]")!.dataset;
}

function linkedDataset(container: HTMLElement): DOMStringMap {
  return container.querySelector<HTMLElement>("[data-linked-colorsteps-state]")!.dataset;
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

describe("GuideColorsteps focus and filter", () => {
  it("publishes binned targets and filters rows at inclusive bin boundaries", async () => {
    const { container } = render(ColorstepsInteractionPlot);
    await until(
      () =>
        container.querySelectorAll(".gg-legend-step").length === 2 &&
        container.querySelectorAll(".gg-legend-target").length === 2 &&
        container.querySelectorAll(".gg-legend-filters input").length === 2,
    );
    const dataset = interactionDataset(container);
    expect(dataset.legendType).toBe("steps");
    expect(dataset.candidates).toBe("4");
    expect(container.querySelectorAll(".gg-points circle")).toHaveLength(4);
    expect(legendTarget(container, "", "0–10")).not.toBeNull();
    expect(legendTarget(container, "", "10–20")).not.toBeNull();

    const show0 = container.querySelector<HTMLInputElement>("input[aria-label='Show 0–10']")!;
    filterClick(show0);
    await until(
      () =>
        interactionDataset(container).candidates === "2" &&
        container.querySelectorAll(".gg-points circle").length === 2,
    );
    expect(show0.checked).toBe(false);
    const events = parseArray<LegendFilterEvent>(interactionDataset(container).filterEvents);
    expect(events.at(-1)).toEqual({
      type: "legend-filter",
      phase: "change",
      source: "pointer",
      clause: {
        scale: "fill",
        field: "score",
        values: [],
        bins: [{ lower: 0, upper: 10, upperInclusive: false }],
        mode: "exclude",
      },
    });
    // 10 belongs to the upper bin (first bin is upper-exclusive) and 20 is
    // included by the last bin's upperInclusive boundary.
    expect(interactionDataset(container).candidates).toBe("2");

    const reset = container.querySelector<HTMLButtonElement>(
      "button[aria-label='Reset legend filters']",
    );
    expect(reset).not.toBeNull();
    reset!.click();
    await until(() => interactionDataset(container).candidates === "4");
  });

  it("previews, commits, and clears colorsteps entries from pointer, focus, click, and Escape", async () => {
    const { container } = render(ColorstepsInteractionPlot);
    await until(() => container.querySelectorAll(".gg-legend-target").length === 2);
    const low = legendTarget(container, "", "0–10");
    const high = legendTarget(container, "", "10–20");

    low.dispatchEvent(new PointerEvent("pointerenter", { bubbles: true, pointerType: "mouse" }));
    await until(() => low.classList.contains("gg-legend-target-active"));
    await until(() => container.querySelectorAll("[data-gg-focused='true']").length === 2);
    let events = parseArray<LegendFocusEvent>(interactionDataset(container).focusEvents);
    expect(events.at(-1)).toMatchObject({
      type: "legend-focus",
      phase: "change",
      state: "transient",
      source: "pointer",
      scale: "fill",
      value: 0,
      label: "0–10",
      keys: ["a", "b"],
    });

    low.dispatchEvent(new PointerEvent("pointerleave", { bubbles: true, pointerType: "mouse" }));
    await until(() => !low.classList.contains("gg-legend-target-active"));
    expect(container.querySelectorAll("[data-gg-focused]")).toHaveLength(0);

    low.focus();
    await until(() => low.classList.contains("gg-legend-target-active"));
    events = parseArray<LegendFocusEvent>(interactionDataset(container).focusEvents);
    expect(events.at(-1)).toMatchObject({
      type: "legend-focus",
      phase: "change",
      state: "transient",
      source: "keyboard",
      scale: "fill",
      value: 0,
      keys: ["a", "b"],
    });

    high.dispatchEvent(clickEvent());
    await until(() => high.getAttribute("aria-pressed") === "true");
    expect(container.querySelector(".gg-legend-clear")).not.toBeNull();
    events = parseArray<LegendFocusEvent>(interactionDataset(container).focusEvents);
    expect(events.at(-1)).toMatchObject({
      type: "legend-focus",
      phase: "change",
      state: "committed",
      source: "pointer",
      scale: "fill",
      value: 10,
      keys: ["c", "d"],
    });

    high.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await until(() => high.getAttribute("aria-pressed") === "false");
    expect(container.querySelector(".gg-legend-clear")).toBeNull();
    events = parseArray<LegendFocusEvent>(interactionDataset(container).focusEvents);
    expect(events.at(-1)).toEqual({
      type: "legend-focus",
      phase: "clear",
      source: "keyboard",
    });

    low.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await until(() => low.getAttribute("aria-pressed") === "true");
    events = parseArray<LegendFocusEvent>(interactionDataset(container).focusEvents);
    expect(events.at(-1)).toMatchObject({
      type: "legend-focus",
      phase: "change",
      state: "committed",
      source: "keyboard",
      value: 0,
      keys: ["a", "b"],
    });
  });

  it("commits and clears linked controller emphasis for binned colorsteps", async () => {
    const { container } = render(LinkedColorstepsFocusPlot);
    await until(
      () =>
        container.querySelectorAll("[data-plot-a] .gg-legend-target").length === 2 &&
        container.querySelectorAll("[data-plot-b] .gg-legend-target").length === 2,
    );
    const before = {
      rendersA: linkedDataset(container).rendersA,
      rendersB: linkedDataset(container).rendersB,
    };
    const lowA = legendTarget(container, "[data-plot-a]", "0–10");
    lowA.dispatchEvent(clickEvent());
    await until(() => linkedDataset(container).transitions === "1");
    expect(linkedDataset(container).emphasized).toBe("a,b");
    expect(linkedDataset(container).callbacksA).toBe("1");
    expect(linkedDataset(container).callbacksB).toBe("0");
    expect(linkedDataset(container).rendersA).toBe(before.rendersA);
    expect(linkedDataset(container).rendersB).toBe(before.rendersB);
    expect(container.querySelectorAll("[data-plot-a] [data-gg-focused='true']")).toHaveLength(2);
    expect(container.querySelectorAll("[data-plot-b] [data-gg-focused='true']")).toHaveLength(2);
    expect(legendTarget(container, "[data-plot-b]", "0–10").getAttribute("aria-pressed")).toBe(
      "true",
    );

    lowA.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await until(
      () =>
        linkedDataset(container).transitions === "2" && linkedDataset(container).emphasized === "",
    );
    expect(lowA.getAttribute("aria-pressed")).toBe("false");
  });

  it("highlights the active bin on mark hover without emphasis or focus events", async () => {
    const { container } = render(LinkedColorstepsFocusPlot);
    await until(
      () =>
        container.querySelectorAll("[data-plot-a] .gg-legend-target").length === 2 &&
        container.querySelector("[data-plot-a] .gg-capture") !== null,
    );
    const low = legendTarget(container, "[data-plot-a]", "0–10");
    const high = legendTarget(container, "[data-plot-a]", "10–20");
    const mark = container.querySelector<SVGGraphicsElement>("[data-plot-a] .gg-points circle")!;
    const bounds = mark.getBoundingClientRect();
    const capture = container.querySelector<HTMLElement>("[data-plot-a] .gg-capture")!;
    capture.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        clientX: bounds.left + bounds.width / 2,
        clientY: bounds.top + bounds.height / 2,
        pointerType: "mouse",
      }),
    );

    await until(() => low.classList.contains("gg-legend-target-active"));
    expect(low.getAttribute("aria-pressed")).toBe("false");
    expect(linkedDataset(container).transitions).toBe("0");
    expect(linkedDataset(container).emphasized).toBe("");
    expect(linkedDataset(container).callbacksA).toBe("0");
    expect(linkedDataset(container).callbacksB).toBe("0");
    expect(container.querySelector("[data-plot-a] .gg-legend-clear")).toBeNull();

    // A legend pointer preview overrides mark hover while it is active.
    high.dispatchEvent(new PointerEvent("pointerenter", { bubbles: true, pointerType: "mouse" }));
    await until(() => high.classList.contains("gg-legend-target-active"));
    expect(low.classList.contains("gg-legend-target-active")).toBe(false);
    high.dispatchEvent(new PointerEvent("pointerleave", { bubbles: true, pointerType: "mouse" }));
    await until(() => low.classList.contains("gg-legend-target-active"));

    capture.dispatchEvent(new PointerEvent("pointerleave", { bubbles: true }));
    await until(() => !low.classList.contains("gg-legend-target-active"));
  });

  it("keeps the continuous colorbar and ramp-only advisory for focus/filter-only colorsteps", async () => {
    const diagnostics: PlotDiagnostic[] = [];
    let spec: PortableSpec | null = null;
    const { container } = render(ColorbarColorstepsDiagnosticPlot, {
      ondiagnostic: (diagnostic: PlotDiagnostic) => diagnostics.push(diagnostic),
      onrender: (_model: unknown, next: PortableSpec) => {
        spec = next;
      },
    });
    await until(
      () =>
        spec !== null &&
        container.querySelector(".gg-legend-ramp") !== null &&
        diagnostics.some((diagnostic) => diagnostic.code === "INTERACTION_LEGEND_DISCRETE_ONLY"),
    );
    expect(spec!.guides?.color).toBeUndefined();
    expect(container.querySelector(".gg-legend-step")).toBeNull();
    expect(container.querySelector(".gg-legend-target")).toBeNull();
    const diagnostic = diagnostics.find(
      (candidate) => candidate.code === "INTERACTION_LEGEND_DISCRETE_ONLY",
    );
    expect(diagnostic).toMatchObject({
      code: "INTERACTION_LEGEND_DISCRETE_ONLY",
      actual: ["ramp"],
    });
    expect(diagnostic?.message).toMatch(/binned colorsteps/i);
    expect(diagnostic?.suggestions.join(" ")).toMatch(/GuideColorsteps/);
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
