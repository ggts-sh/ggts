import { describe, expect, it } from "bun:test";
import { aes, gg } from "@ggts-sh/spec";

import {
  activeLegendFilterBindings,
  buildInteractiveLegendEntries,
  computeFilterableLegendEntries,
  filterFieldFor,
  hasScaledConstantEntry,
  isLegendValueKeyVisible,
  isLegendValueVisible,
  legendFilterValueKeys,
  legendValueToken,
  nextLegendFilterValues,
  reconcileLegendFilterCapabilityAndMode,
  reconcileLegendFilterCatalogs,
  reconcileLegendFilterClause,
  reconcileLegendFilterValues,
  resolveLegendFilterOptions,
  resolveLegendFilterReset,
  resolveLegendFilterToggle,
} from "../src/interaction-entry.js";
import { runPipeline } from "../src/pipeline/run-pipeline-full.js";
import type { SceneDiscreteLegend } from "../src/scene.js";

const catalog = ["west", "east", "north"] as const;

describe("legend filter value tokens and toggles", () => {
  it("normalizes -0 and 0 identically across token and visibility checks", () => {
    expect(legendValueToken(-0)).toBe(legendValueToken(0));
    const keys = legendFilterValueKeys([0]);
    expect(isLegendValueKeyVisible(keys, -0, "exclude")).toBe(false);
    expect(isLegendValueKeyVisible(keys, -0, "include")).toBe(true);
    expect(reconcileLegendFilterValues([-0], [0])).toEqual([-0]);
    expect(nextLegendFilterValues([0], -0, [0], "exclude", true)).toEqual([]);
  });

  it("handles exclude, include, single-select, and typed value distinction", () => {
    let values = nextLegendFilterValues([], "west", catalog, "exclude", true);
    expect(values).toEqual(["west"]);
    expect(isLegendValueVisible(values, "west", "exclude")).toBe(false);
    expect(isLegendValueVisible(values, "east", "exclude")).toBe(true);

    values = nextLegendFilterValues(values, "west", catalog, "exclude", true);
    expect(values).toEqual([]);
    expect(nextLegendFilterValues(["1"], 1, ["1", 1], "exclude", true)).toEqual(["1", 1]);

    expect(nextLegendFilterValues(catalog, "east", catalog, "include", true)).toEqual([
      "west",
      "north",
    ]);
    expect(nextLegendFilterValues([], "east", catalog, "exclude", false)).toEqual([
      "west",
      "north",
    ]);
    expect(nextLegendFilterValues([], "east", catalog, "include", false)).toEqual(["east"]);
    expect(reconcileLegendFilterValues(["west", "gone"], catalog)).toEqual(["west"]);
  });

  it("keeps Set membership parity with linear visibility checks", () => {
    const entries = Array.from({ length: 120 }, (_, i) => `cat-${i}`);
    const clause = ["cat-0", "cat-50", "cat-119", "cat-missing"];
    const valueKeys = legendFilterValueKeys(clause);
    for (const entry of entries) {
      const present = entry === "cat-0" || entry === "cat-50" || entry === "cat-119";
      expect(isLegendValueKeyVisible(valueKeys, entry, "exclude")).toBe(!present);
      expect(isLegendValueKeyVisible(valueKeys, entry, "include")).toBe(present);
      expect(isLegendValueVisible(clause, entry, "exclude")).toBe(!present);
      expect(isLegendValueVisible(clause, entry, "include")).toBe(present);
    }
  });
});

describe("hasScaledConstantEntry", () => {
  const legend: SceneDiscreteLegend = {
    type: "discrete",
    scale: "color",
    title: "Color",
    x: 0,
    y: 0,
    width: 60,
    height: 48,
    swatchSize: 10,
    entries: [{ value: 0, label: "zero", color: "#000", y: 0 }],
  };

  it("detects visible scaled constants including -0/0 equivalence and ignores hidden ones", () => {
    expect(hasScaledConstantEntry({ layerScaledConstants: [{ color: -0 }] }, legend)).toBe(true);
    expect(hasScaledConstantEntry({ layerScaledConstants: [{ color: "hidden" }] }, legend)).toBe(
      false,
    );
    expect(hasScaledConstantEntry({ layerScaledConstants: [{}] }, legend)).toBe(false);
  });

  it("keeps rowless annotation constants filterable while blocking rowful constants", () => {
    const rowless = gg(
      [
        { x: 1, y: 1, group: "a" },
        { x: 2, y: 2, group: "b" },
      ],
      aes({ x: "x", y: "y" }),
    )
      .geomLine({ aes: { linetype: "group" } })
      .geomRule({ yintercept: 2, aes: { linetype: { value: "threshold", scale: true } } })
      .scaleLinetypeDiscrete()
      .spec();
    const rowlessModel = runPipeline(rowless, { width: 320, height: 240 });
    expect(
      computeFilterableLegendEntries(rowlessModel, { mode: "exclude", multiple: true }, []),
    ).toHaveLength(2);

    const rowful = gg(
      [
        { x: 1, y: 1, group: "a" },
        { x: 2, y: 2, group: "b" },
      ],
      aes({ x: "x", y: "y" }),
    )
      .geomPoint({ aes: { color: "group" } })
      .geomLine({ aes: { color: { value: "ref", scale: true } } })
      .spec();
    const rowfulModel = runPipeline(rowful, { width: 320, height: 240 });
    expect(
      computeFilterableLegendEntries(rowfulModel, { mode: "exclude", multiple: true }, []),
    ).toEqual([]);
  });
});

describe("legend filter state transitions", () => {
  const discreteLegend: SceneDiscreteLegend = {
    type: "discrete",
    scale: "color",
    title: "Group",
    x: 0,
    y: 0,
    width: 60,
    height: 48,
    swatchSize: 10,
    entries: [
      { value: "north", label: "N…", fullLabel: "North region", color: "#111", y: 0 },
      { value: "south", label: "S…", fullLabel: "South region", color: "#eee", y: 24 },
    ],
  };

  it("toggles and resets using fullLabel in announcements without freezing outputs", () => {
    const [entry] = buildInteractiveLegendEntries([discreteLegend]);
    const target = {
      legend: discreteLegend,
      entry: entry!.entry,
      field: "group",
      visible: true,
    };
    const toggled = resolveLegendFilterToggle(
      { mode: "exclude", multiple: true },
      [],
      target,
      "pointer",
    );
    expect(toggled).toEqual({
      clauses: [{ scale: "color", field: "group", values: ["north"], mode: "exclude" }],
      visible: false,
      event: {
        type: "legend-filter",
        phase: "change",
        source: "pointer",
        clause: { scale: "color", field: "group", values: ["north"], mode: "exclude" },
      },
      announcement: "North region hidden.",
    });
    expect(Object.isFrozen(toggled!.clauses)).toBe(false);
    expect(resolveLegendFilterReset(toggled!.clauses, "keyboard")).toEqual({
      clauses: [],
      event: { type: "legend-filter", phase: "clear", source: "keyboard", clause: null },
    });
  });

  it("atomically resets active clauses on capability disable, field remap, or mode change", () => {
    const clauses = [
      { scale: "color" as const, field: "group", values: ["north"], mode: "exclude" as const },
    ];
    const remappedSpec = gg([{ x: 1, y: 1, other: "a" }], aes({ x: "x", y: "y", color: "other" }))
      .geomPoint()
      .spec();
    const remapResult = reconcileLegendFilterCapabilityAndMode(
      clauses,
      "exclude",
      { mode: "exclude", multiple: true },
      activeLegendFilterBindings(remappedSpec),
    );
    expect(remapResult.clauses).toEqual([]);
    expect(remapResult.events).toEqual([
      { type: "legend-filter", phase: "clear", source: "programmatic", clause: null },
    ]);

    const sameBindings = new Map([["color", new Set(["group"])]]);
    const modeResult = reconcileLegendFilterCapabilityAndMode(
      clauses,
      "exclude",
      { mode: "include", multiple: true },
      sameBindings,
    );
    expect(modeResult.clauses).toEqual([]);
    expect(modeResult.appliedMode).toBe("include");
    expect(modeResult.events).toEqual([
      { type: "legend-filter", phase: "clear", source: "programmatic", clause: null },
    ]);
  });

  it("reconciles catalogs and emits programmatic change/remove events", () => {
    const bin = { lower: 0, upper: 10, upperInclusive: false };
    expect(
      reconcileLegendFilterClause(
        {
          scale: "fill",
          field: "score",
          source: "stat",
          values: ["north"],
          bins: [bin],
          mode: "exclude",
        },
        { kind: "values", values: ["north", "south"] },
      ),
    ).toEqual({
      removed: false,
      clause: { scale: "fill", field: "score", values: ["north"], mode: "exclude" },
    });

    const bindings = new Map([["color", new Set(["group"])]]);
    const initialEntries = [
      { legend: discreteLegend, entry: discreteLegend.entries[0]!, field: "group", visible: true },
      { legend: discreteLegend, entry: discreteLegend.entries[1]!, field: "group", visible: true },
    ];
    const seeded = reconcileLegendFilterCatalogs(
      [{ scale: "color", field: "group", values: ["north", "south"], mode: "exclude" }],
      true,
      bindings,
      initialEntries,
      new Map(),
    );
    expect(seeded.events).toEqual([]);

    const shrunk = reconcileLegendFilterCatalogs(
      seeded.clauses,
      true,
      bindings,
      [initialEntries[1]!],
      seeded.fingerprints,
    );
    expect(shrunk.events).toEqual([
      {
        type: "legend-filter",
        phase: "change",
        source: "programmatic",
        clause: { scale: "color", field: "group", values: ["south"], mode: "exclude" },
      },
    ]);

    const removed = reconcileLegendFilterCatalogs(
      shrunk.clauses,
      true,
      bindings,
      [],
      shrunk.fingerprints,
    );
    expect(removed.events).toEqual([
      {
        type: "legend-filter",
        phase: "remove",
        source: "programmatic",
        clause: { scale: "color", field: "group", values: ["south"], mode: "exclude" },
      },
    ]);
  });

  it("validates runtime mode in resolveLegendFilterOptions and inspects secondary aesthetics", () => {
    const invalidMode = "toggle" as unknown as "include" | "exclude";
    expect(() => resolveLegendFilterOptions({ mode: invalidMode })).toThrow(TypeError);
    expect(resolveLegendFilterOptions(null as unknown as boolean)).toBeNull();

    const mergedLegend: SceneDiscreteLegend = {
      ...discreteLegend,
      aesthetics: ["color", "shape"],
    };
    expect(
      filterFieldFor(
        {
          layerFields: [
            [
              { channel: "color", field: "group" },
              { channel: "shape", field: "other" },
            ],
          ],
        },
        mergedLegend.aesthetics ?? mergedLegend.scale,
      ),
    ).toBeNull();
    expect(
      hasScaledConstantEntry({ layerScaledConstants: [{ shape: "north" }] }, mergedLegend),
    ).toBe(true);
  });
});
