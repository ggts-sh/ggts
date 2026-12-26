import { describe, expect, it, spyOn } from "bun:test";
import { fromPartial } from "@total-typescript/shoehorn";

import type { PointsBatch, RectsBatch, Scene } from "../src/index.js";
import {
  EMPHASIS_RING_DENSITY_LIMIT,
  EMPTY_INTERACTION_MASKS,
  projectEmphasizedAnchors,
  projectInteractionMasks,
  projectSelectedAnchors,
  projectSemanticPresentation,
  resolvePresentationFocusKeys,
  resolveRectFocusPrimitives,
  type PlotInteractionInterval,
  type SemanticMark,
} from "../src/interaction-entry.js";

function pointScene(count: number): Pick<Scene, "batches" | "panels"> {
  const positions = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    positions[i * 2] = i * 10;
    positions[i * 2 + 1] = i * 5;
  }
  const batch = fromPartial<PointsBatch>({
    kind: "points",
    layerIndex: 0,
    panelIndex: 0,
    positions,
    rowIndex: Uint32Array.from({ length: count }, (_, i) => i),
    size: 3,
    alpha: 1,
    shape: "circle",
    fill: null,
  });
  return {
    batches: [batch],
    panels: [fromPartial({ id: "panel:0", x: 10, y: 20, width: 200, height: 150 })],
  };
}

function pointMarks(count: number): SemanticMark[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    layerIndex: 0,
    batchIndex: 0,
    primitiveIndex: i,
    panelId: "panel:0",
    kind: "points",
    xValue: i,
    yValue: i,
    keys: [`k${i}`],
  }));
}

function rectScene(count: number): Pick<Scene, "batches" | "panels"> {
  const rects = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    rects[i * 4] = i * 20;
    rects[i * 4 + 1] = 0;
    rects[i * 4 + 2] = 15;
    rects[i * 4 + 3] = 40;
  }
  const batch = fromPartial<RectsBatch>({
    kind: "rects",
    layerIndex: 0,
    panelIndex: 0,
    rects,
    rowIndex: Uint32Array.from({ length: count }, (_, i) => i),
    alpha: 1,
    fill: null,
  });
  return {
    batches: [batch],
    panels: [fromPartial({ id: "panel:0", x: 0, y: 0, width: 200, height: 100 })],
  };
}

describe("projectSemanticPresentation", () => {
  it("projects selectedKeys and intervalKeys into ungated selection rings without muting", () => {
    const count = EMPHASIS_RING_DENSITY_LIMIT + 4;
    const scene = pointScene(count);
    const marks = pointMarks(count);
    const selectedKeys = Array.from({ length: count - 2 }, (_, i) => `k${i}`);
    const intervalKeys = [`k${count - 3}`, `k${count - 2}`];
    const intervals: PlotInteractionInterval<PropertyKey>[] = [
      { panelId: "panel:0", preset: "independent", domains: {}, keys: intervalKeys },
    ];

    const projection = projectSemanticPresentation({
      scene,
      marks,
      selectedKeys,
      intervalKeys,
      intervals,
      emphasisKeys: [],
      inspectionFocus: null,
    });

    // Deduplicated union of selectedKeys (0..50) and intervalKeys (49..50) = 51 rings (> 48 limit).
    expect(projection.selectedAnchors).toHaveLength(count - 1);
    expect(projection.selectedAnchors.every((anchor) => anchor.chrome === "ring")).toBe(true);
    expect(projection.emphasizedAnchors).toEqual([]);
    expect(projection.presentationFocusKeys).toEqual([]);
    expect(projection.interactionMasks).toBe(EMPTY_INTERACTION_MASKS);
    expect(projection.intervalConsumptionCandidates).toBe(marks);
  });

  it("density-gates emphasis rings while keeping masks focused on emphasis and hovered mark", () => {
    const count = EMPHASIS_RING_DENSITY_LIMIT + 2;
    const scene = pointScene(count);
    const marks = pointMarks(count);
    const emphasisKeys = Array.from({ length: count - 1 }, (_, i) => `k${i}`);

    const projection = projectSemanticPresentation({
      scene,
      marks,
      selectedKeys: [],
      intervalKeys: [],
      intervals: [],
      emphasisKeys,
      inspectionFocus: { sourceKeys: [`k${count - 1}`], key: `k${count - 1}`, kind: "points" },
    });

    expect(projection.emphasizedAnchors).toHaveLength(count - 1);
    expect(projection.emphasizedAnchors.every((anchor) => anchor.chrome === "none")).toBe(true);
    expect(projection.presentationFocusKeys).toHaveLength(count);
    expect(projection.interactionMasks[0]?.focusedCount).toBe(count);
    expect(projection.interactionMasks[0]?.isFocused(count - 1)).toBe(true);
  });

  it("reuses emphasisKeys reference when focus is already contained in emphasisKeySet", () => {
    const emphasisKeys: readonly PropertyKey[] = ["k0", "k1"];
    const emphasisKeySet = new Set(emphasisKeys);
    const resolved = resolvePresentationFocusKeys({
      emphasisKeys,
      emphasisKeySet,
      inspectionFocus: { sourceKeys: ["k0"], key: "k1", kind: "paths" },
      muteSiblingsOnInspect: false,
    });
    expect(resolved).toBe(emphasisKeys);
  });

  it("lifts any hovered mark kind out of active legend mute", () => {
    const emphasisKeys: readonly PropertyKey[] = ["k0"];
    for (const kind of ["points", "paths", "rects", "segments", "glyphs"]) {
      const resolved = resolvePresentationFocusKeys({
        emphasisKeys,
        inspectionFocus: { sourceKeys: ["k2"], key: null, kind },
        muteSiblingsOnInspect: false,
      });
      expect(resolved).toEqual(["k0", "k2"]);
    }
  });

  it("keeps hover tooltip-only by default and builds keyless rect masks when muteSiblings is on", () => {
    const scene = rectScene(3);
    const keylessMarks: SemanticMark[] = Array.from({ length: 3 }, (_, i) => ({
      id: i,
      layerIndex: 0,
      batchIndex: 0,
      primitiveIndex: i,
      panelId: "panel:0",
      kind: "rects",
      xValue: i,
      yValue: i,
      keys: [],
    }));
    const rectFocus = {
      sourceKeys: [],
      key: null,
      kind: "rects",
      primitives: [{ batchIndex: 0, primitiveIndex: 1 }],
    };

    const off = projectSemanticPresentation({
      scene,
      marks: keylessMarks,
      selectedKeys: [],
      intervalKeys: [],
      intervals: [],
      emphasisKeys: [],
      muteSiblingsOnInspect: false,
      inspectionFocus: rectFocus,
    });
    expect(off.interactionMasks).toBe(EMPTY_INTERACTION_MASKS);

    const on = projectSemanticPresentation({
      scene,
      marks: keylessMarks,
      selectedKeys: [],
      intervalKeys: [],
      intervals: [],
      emphasisKeys: [],
      muteSiblingsOnInspect: true,
      inspectionFocus: rectFocus,
    });
    expect(on.interactionMasks[0]?.focusedCount).toBe(1);
    expect(on.interactionMasks[0]?.isFocused(0)).toBe(false);
    expect(on.interactionMasks[0]?.isFocused(1)).toBe(true);
    expect(on.interactionMasks[0]?.isFocused(2)).toBe(false);
  });

  it("skips interval consumption candidates for union intervals and empty scenes", () => {
    const marks = pointMarks(2);
    const unionProjection = projectSemanticPresentation({
      scene: null,
      marks,
      selectedKeys: ["k0"],
      intervalKeys: [],
      intervals: [{ panelId: "panel:0", preset: "union", domains: {}, keys: ["k0"] }],
      emphasisKeys: ["k1"],
      inspectionFocus: null,
    });
    expect(unionProjection.selectedAnchors).toEqual([]);
    expect(unionProjection.emphasizedAnchors).toEqual([]);
    expect(unionProjection.interactionMasks).toBe(EMPTY_INTERACTION_MASKS);
    expect(unionProjection.intervalConsumptionCandidates).toEqual([]);

    const nonUnionProjection = projectSemanticPresentation({
      scene: null,
      marks,
      selectedKeys: ["k0"],
      intervalKeys: [],
      intervals: [{ panelId: "panel:0", preset: "independent", domains: {}, keys: ["k0"] }],
      emphasisKeys: ["k1"],
      inspectionFocus: null,
    });
    expect(nonUnionProjection.selectedAnchors).toEqual([]);
    expect(nonUnionProjection.emphasizedAnchors).toEqual([]);
    expect(nonUnionProjection.interactionMasks).toBe(EMPTY_INTERACTION_MASKS);
    expect(nonUnionProjection.intervalConsumptionCandidates).toBe(marks);
  });

  it("handles duplicate emphasisKeys identically with or without emphasisKeySet", () => {
    const emphasisKeys: readonly PropertyKey[] = ["k0", "k0"];
    const withSet = resolvePresentationFocusKeys({
      emphasisKeys,
      emphasisKeySet: new Set(emphasisKeys),
      inspectionFocus: { sourceKeys: ["k1"], key: "k1", kind: "points" },
    });
    const withoutSet = resolvePresentationFocusKeys({
      emphasisKeys,
      inspectionFocus: { sourceKeys: ["k1"], key: "k1", kind: "points" },
    });
    expect(withSet).toEqual(["k0", "k1"]);
    expect(withSet).toEqual(withoutSet);
  });

  it("exposes matching focused projection helpers", () => {
    const scene = pointScene(2);
    const marks = pointMarks(2);
    expect(projectSelectedAnchors(scene, marks, ["k0"], ["k1"])).toHaveLength(2);
    expect(projectEmphasizedAnchors(scene, marks, ["k0"])).toHaveLength(1);
    expect(
      resolveRectFocusPrimitives({
        emphasisKeyCount: 0,
        muteSiblingsOnInspect: true,
        inspectionFocus: {
          sourceKeys: [],
          key: null,
          kind: "rects",
          primitives: [{ batchIndex: 0, primitiveIndex: 0 }],
        },
      }),
    ).toEqual([{ batchIndex: 0, primitiveIndex: 0 }]);
    expect(projectInteractionMasks(scene.batches, marks, [], null)).toBe(EMPTY_INTERACTION_MASKS);
  });

  it("avoids rebuilding the emphasis key Set when lifting a muted mark with emphasisKeySet", () => {
    const count = 128;
    const scene = pointScene(count);
    const marks = pointMarks(count);
    const emphasisKeys = Array.from({ length: count - 1 }, (_, i) => `k${i}`);
    const emphasisKeySet = new Set(emphasisKeys);
    const adds = spyOn(Set.prototype, "add");
    try {
      const focusKeys = resolvePresentationFocusKeys({
        emphasisKeys,
        emphasisKeySet,
        inspectionFocus: { sourceKeys: [`k${count - 1}`], key: `k${count - 1}`, kind: "points" },
      });
      const masks = projectInteractionMasks(scene.batches, marks, focusKeys, null, {
        keys: emphasisKeys,
        set: emphasisKeySet,
      });
      expect(focusKeys).toHaveLength(count);
      expect(masks[0]?.focusedCount).toBe(count);
      expect(masks[0]?.isFocused(count - 1)).toBe(true);
      expect(adds).not.toHaveBeenCalled();
    } finally {
      adds.mockRestore();
    }
  });
});
