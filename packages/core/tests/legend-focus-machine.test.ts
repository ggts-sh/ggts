import { describe, expect, it } from "bun:test";

import {
  buildInteractiveLegendEntries,
  clampLegendRovingIndex,
  createLegendEntryKeyIndex,
  findLegendPressedIdentity,
  hasImplicitStepsPreviewLegend,
  legendFocusChangeEvent,
  legendFocusDiscreteOnlyDiagnostics,
  legendInteractionSource,
  moveLegendRovingIndex,
  NO_EMPHASIS,
  planLegendCommittedReconcile,
  planLegendFocusDisabledClear,
  planLegendRovingFocusSync,
  reconcileLegendPreview,
  resolveLegendClearControlSource,
  resolveLegendClickAction,
  resolveLegendCommitAction,
  resolveLegendEmphasisKeys,
  resolveLegendKeyAction,
  resolveLegendPointerUpAction,
  resolveLegendPreviewDismissAction,
  resolveLegendPreviewKeysDecision,
  sameLegendEntryIdentity,
  samePropertyKeySet,
  shouldEmitLegendFocusClear,
  shouldRenderInteractionLiveRegion,
} from "../src/interaction-entry.js";
import type { SceneDiscreteLegend, SceneRampLegend, SceneStepsLegend } from "../src/scene.js";

const discreteFill: SceneDiscreteLegend = {
  type: "discrete",
  scale: "fill",
  title: "Channel",
  x: 10,
  y: 12,
  width: 124,
  height: 72,
  swatchSize: 12,
  entries: [
    { value: "web", label: "W…", fullLabel: "Web channel", color: "#123456", y: 18 },
    { value: "store", label: "Store", color: "#654321", y: 42 },
  ],
};

const discreteColor: SceneDiscreteLegend = {
  type: "discrete",
  scale: "color",
  title: "Tone",
  x: 200,
  y: 12,
  width: 100,
  height: 48,
  swatchSize: 12,
  entries: [{ value: "a", label: "A", color: "#000", y: 18 }],
};

const ramp: SceneRampLegend = {
  type: "ramp",
  scale: "color",
  title: "Score",
  x: 10,
  y: 12,
  width: 80,
  height: 120,
  rampWidth: 12,
  rampHeight: 80,
  stops: [
    [0, "#000"],
    [1, "#fff"],
  ],
  ticks: [{ y: 0, label: "10" }],
};

const steps: SceneStepsLegend = {
  type: "steps",
  scale: "color",
  title: "Score",
  x: 10,
  y: 12,
  width: 80,
  height: 60,
  direction: "vertical",
  stepWidth: 12,
  stepHeight: 24,
  entries: [
    {
      value: 0,
      lower: 0,
      upper: 10,
      upperInclusive: true,
      label: "0–10",
      color: "#111",
      y: 0,
    },
  ],
};

describe("legendFocusChangeEvent and implicit steps preview", () => {
  it("emits fullLabel when available and falls back to label", () => {
    expect(
      legendFocusChangeEvent({
        state: "committed",
        source: "pointer",
        identity: { scale: "fill", entryIndex: 0 },
        entry: discreteFill.entries[0]!,
        keys: ["k1"],
      }).label,
    ).toBe("Web channel");
    expect(
      legendFocusChangeEvent({
        state: "transient",
        source: "keyboard",
        identity: { scale: "fill", entryIndex: 1 },
        entry: discreteFill.entries[1]!,
        keys: ["k2"],
      }).label,
    ).toBe("Store");
  });

  it("enables implicit mark preview for any focused steps legend matching enabled channels", () => {
    expect(
      hasImplicitStepsPreviewLegend({
        legendFocusEnabled: true,
        legendFocusPreviewEnabled: true,
        hasExplicitInspect: false,
        legends: [steps],
        channels: "all",
      }),
    ).toBe(true);
    expect(
      hasImplicitStepsPreviewLegend({
        legendFocusEnabled: true,
        legendFocusPreviewEnabled: true,
        hasExplicitInspect: false,
        legends: [steps],
        channels: new Set(["color"]),
      }),
    ).toBe(true);
    expect(
      hasImplicitStepsPreviewLegend({
        legendFocusEnabled: true,
        legendFocusPreviewEnabled: true,
        hasExplicitInspect: false,
        legends: [steps],
        channels: new Set(["shape"]),
      }),
    ).toBe(false);
    expect(
      hasImplicitStepsPreviewLegend({
        legendFocusEnabled: true,
        legendFocusPreviewEnabled: false,
        hasExplicitInspect: false,
        legends: [steps],
        channels: "all",
      }),
    ).toBe(false);
    expect(
      hasImplicitStepsPreviewLegend({
        legendFocusEnabled: true,
        legendFocusPreviewEnabled: true,
        hasExplicitInspect: false,
        legends: [ramp],
        channels: "all",
      }),
    ).toBe(false);
  });
});

describe("legendFocusDiscreteOnlyDiagnostics", () => {
  it("evaluates each enabled channel independently so discrete shape does not hide color ramp", () => {
    const diagnostics = legendFocusDiscreteOnlyDiagnostics(
      true,
      [discreteFill, ramp],
      new Set(["fill", "color"]),
    );
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      code: "INTERACTION_LEGEND_DISCRETE_ONLY",
      actual: ["ramp"],
    });
  });
});

describe("identity, roving, emphasis, and reconcile", () => {
  const entries = buildInteractiveLegendEntries([discreteFill, discreteColor]);
  const keyIndex = createLegendEntryKeyIndex([
    [{ scale: "fill", entryIndex: 0 }, ["a", "c"]],
    [{ scale: "fill", entryIndex: 1 }, ["b"]],
    [{ scale: "color", entryIndex: 0 }, ["a", "c"]],
  ]);

  it("compares structured identities and sources without string keys", () => {
    expect(
      sameLegendEntryIdentity({ scale: "fill", entryIndex: 0 }, { scale: "fill", entryIndex: 0 }),
    ).toBe(true);
    expect(
      sameLegendEntryIdentity({ scale: "fill", entryIndex: 0 }, { scale: "color", entryIndex: 0 }),
    ).toBe(false);
    expect(legendInteractionSource("focus")).toBe("keyboard");
    expect(legendInteractionSource("touch")).toBe("touch");
    expect(samePropertyKeySet(["a", "b"], ["b", "a"])).toBe(true);
    expect(Object.isFrozen(NO_EMPHASIS)).toBe(false);
  });

  it("resolves pressed identity with committed tie-breaking", () => {
    expect(findLegendPressedIdentity({ keys: [], entries, keyIndex, committed: null })).toBeNull();
    expect(
      findLegendPressedIdentity({ keys: ["a", "c"], entries, keyIndex, committed: null }),
    ).toBeNull();
    expect(
      findLegendPressedIdentity({
        keys: ["c", "a"],
        entries,
        keyIndex,
        committed: { identity: { scale: "fill", entryIndex: 0 }, keys: ["a", "c"] },
      }),
    ).toEqual({ scale: "fill", entryIndex: 0 });
    expect(findLegendPressedIdentity({ keys: ["b"], entries, keyIndex, committed: null })).toEqual({
      scale: "fill",
      entryIndex: 1,
    });
  });

  it("handles preview empty-key suppression, controller guard, and roving clamping", () => {
    expect(resolveLegendPreviewKeysDecision([], "pointer")).toEqual({
      type: "clear",
    });
    expect(resolveLegendPreviewDismissAction("pointer", false)).toEqual({
      type: "clear-only",
      source: "pointer",
    });
    expect(resolveLegendPreviewDismissAction("focus", true)).toEqual({
      type: "clear-and-emit",
      source: "keyboard",
    });
    expect(
      resolveLegendEmphasisKeys({
        legendFocusEnabled: false,
        previewKeys: ["p"],
        controllerKeys: ["c"],
        localKeys: ["l"],
      }),
    ).toEqual(["c"]);
    expect(clampLegendRovingIndex(Number.NaN, 4)).toBe(0);
    expect(moveLegendRovingIndex(0, "End", 3)).toBe(2);
    expect(moveLegendRovingIndex(2, "ArrowRight", 3)).toBe(2);
  });

  it("plans preview, committed, disabled-clear, and roving-focus reconciliation", () => {
    const preview = { identity: { scale: "fill" as const, entryIndex: 0 }, keys: ["a", "c"] };
    expect(reconcileLegendPreview({ preview, entries, keyIndex })).toBe(preview);
    expect(
      reconcileLegendPreview({
        preview: { identity: { scale: "fill", entryIndex: 9 }, keys: ["x"] },
        entries,
        keyIndex,
      }),
    ).toBeNull();
    expect(
      planLegendCommittedReconcile({
        committed: { identity: { scale: "fill", entryIndex: 0 }, keys: ["stale"] },
        entries,
        keyIndex,
        usesLocalEmphasis: true,
        localEmphasisCount: 1,
      }),
    ).toEqual({ type: "clear-committed-local-emit" });
    expect(
      planLegendFocusDisabledClear({
        legendFocusEnabled: false,
        hasPreview: true,
        hasCommitted: false,
        hasLocalEmphasis: false,
        usesLocalEmphasis: false,
      }),
    ).toEqual({ type: "clear-host" });
    expect(
      planLegendRovingFocusSync({ currentRoving: 5, entryCount: 2, focusedIndex: Number.NaN }),
    ).toEqual({ type: "refocus", nextIndex: 1, returnIndex: 0 });
  });

  it("routes keyboard, touch, click, clear, commit, and live-region decisions", () => {
    expect(resolveLegendKeyAction("Enter")).toEqual({
      preventDefault: true,
      action: { type: "commit" },
    });
    expect(resolveLegendKeyAction("Escape")).toEqual({
      preventDefault: true,
      action: { type: "clear" },
    });
    expect(resolveLegendPointerUpAction("touch", 1, 1)).toEqual({ type: "touch-commit" });
    expect(resolveLegendClickAction(true, 0)).toEqual({
      type: "suppress",
    });
    expect(resolveLegendClearControlSource(1, "touch")).toBe("touch");
    expect(
      resolveLegendCommitAction({
        pressed: null,
        identity: { scale: "fill", entryIndex: 0 },
        keyCount: 0,
        entrySource: "keyboard",
      }),
    ).toEqual({ type: "ignore" });
    expect(
      resolveLegendCommitAction({
        pressed: { scale: "fill", entryIndex: 0 },
        identity: { scale: "fill", entryIndex: 0 },
        keyCount: 0,
        entrySource: "pointer",
      }),
    ).toEqual({ type: "toggle-clear", source: "pointer" });
    expect(shouldEmitLegendFocusClear(false, false, 0)).toBe(false);
    expect(shouldRenderInteractionLiveRegion(false, false, true)).toBe(true);
  });
});
