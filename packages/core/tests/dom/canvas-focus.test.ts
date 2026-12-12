import { describe, expect, it } from "bun:test";

import { drawStratum } from "../../src/dom/canvas.ts";
import type { PathsBatch, PointsBatch } from "../../src/scene.ts";
import {
  paths,
  points,
  recordingContext,
  rects,
  resolve,
  scene,
  segments,
} from "./canvas-fixtures.ts";

describe("drawStratum focus presentation", () => {
  it("keeps the unpresented opaque point fast path as one fill and fills translucent points individually", () => {
    const opaque: PointsBatch = { ...points, alpha: 1 };
    const opaqueRun = recordingContext();
    drawStratum(opaqueRun.ctx, scene([opaque]), [opaque], resolve);

    const opaqueFills = opaqueRun.calls.filter((call) => call.name === "fill");
    expect(opaqueFills).toHaveLength(1);
    expect(opaqueFills[0]!.alpha).toBe(1);

    const translucentRun = recordingContext();
    drawStratum(translucentRun.ctx, scene([points]), [points], resolve);
    const translucentFills = translucentRun.calls.filter((call) => call.name === "fill");
    expect(translucentFills).toHaveLength(3);
    expect(translucentFills.every((call) => call.alpha === 0.8)).toBe(true);
  });

  it("draws muted point primitives before focused primitives", () => {
    const { ctx, calls } = recordingContext();
    drawStratum(ctx, scene([points]), [points], resolve, {
      focusMasks: [Uint8Array.from([0, 1, 0])],
      mutedAlpha: 0.25,
    });

    const arcs = calls.filter((call) => call.name === "arc");
    expect(arcs.map((call) => [call.args[0], call.alpha])).toEqual([
      [1, 0.2],
      [3, 0.2],
      [2, 0.8],
    ]);
    // Both passes are translucent (0.2 and 0.8), so each point composites individually.
    expect(calls.filter((call) => call.name === "fill")).toHaveLength(3);
  });

  it("groups alternating categorical colors during masked draws and batches opaque focused marks", () => {
    const count = 100;
    const colored: PointsBatch = {
      ...points,
      alpha: 1,
      positions: Float32Array.from(
        Array.from({ length: count }, (_, index) => [index, index]).flat(),
      ),
      rowIndex: Uint32Array.from({ length: count }, (_, index) => index),
      colors: Array.from({ length: count }, (_, index) => (index % 2 === 0 ? "red" : "blue")),
    };
    const { ctx, calls } = recordingContext();
    drawStratum(ctx, scene([colored]), [colored], resolve, {
      focusMasks: [Uint8Array.from({ length: count }, (_, index) => (index % 10 === 0 ? 1 : 0))],
    });

    const fills = calls.filter((call) => call.name === "fill");
    // Muted pass (alpha 0.36) groups 40 red marks then 50 blue marks (one fill per mark);
    // focused pass (alpha 1) batches all 10 focused red marks into a single fill.
    const mutedFills = fills.filter((c) => c.alpha < 1);
    const focusedFills = fills.filter((c) => c.alpha === 1);
    expect(mutedFills).toHaveLength(90);
    expect(mutedFills.slice(0, 40).every((c) => c.fillStyle === "red")).toBe(true);
    expect(mutedFills.slice(40).every((c) => c.fillStyle === "blue")).toBe(true);
    expect(focusedFills.map((c) => c.fillStyle)).toEqual(["red"]);
    expect(calls.filter((call) => call.name === "arc")).toHaveLength(count);
  });

  it("keeps global first-seen color order when the first color is muted-only", () => {
    // colors: red (index 0, muted), blue (1, focused), red (2, focused).
    // Global first-seen is still red→blue even though the focused pass only
    // draws blue then red indices — paint order must not flip to blue→red.
    const colored: PointsBatch = {
      ...points,
      positions: Float32Array.from([0, 0, 1, 1, 2, 2]),
      rowIndex: Uint32Array.from([0, 1, 2]),
      colors: ["red", "blue", "red"],
    };
    const { ctx, calls } = recordingContext();
    drawStratum(ctx, scene([colored]), [colored], resolve, {
      focusMasks: [Uint8Array.from([0, 1, 1])],
      mutedAlpha: 0.25,
    });
    const focusedFills = calls.filter((call) => call.name === "fill" && call.alpha === 0.8);
    expect(focusedFills.map((c) => c.fillStyle)).toEqual(["red", "blue"]);
    const focusedArcs = calls.filter((call) => call.name === "arc" && call.alpha === 0.8);
    // red index 2 (x=2) then blue index 1 (x=1) — order follows color groups, not index.
    expect(focusedArcs.map((c) => c.args[0])).toEqual([2, 1]);
  });

  it("falls back to run-length when more than 64 global colors are present", () => {
    // Mixed mask so drawPointsSubset (not the all-focused fast path) runs.
    const count = 70;
    const colored: PointsBatch = {
      ...points,
      positions: Float32Array.from(
        Array.from({ length: count }, (_, index) => [index, index]).flat(),
      ),
      rowIndex: Uint32Array.from({ length: count }, (_, index) => index),
      colors: Array.from({ length: count }, (_, index) => `c${index}`),
    };
    const mask = Uint8Array.from({ length: count }, (_, index) => (index % 2 === 0 ? 1 : 0));
    const { ctx, calls } = recordingContext();
    drawStratum(ctx, scene([colored]), [colored], resolve, {
      focusMasks: [mask],
      mutedAlpha: 0.25,
    });
    // Unique color per point → each included point is its own run → one fill
    // per included primitive across muted + focused passes (= count).
    expect(calls.filter((call) => call.name === "fill").length).toBe(count);
    expect(calls.filter((call) => call.name === "arc")).toHaveLength(count);
  });

  it("uses the theme muted alpha and treats missing mask entries as muted", () => {
    const { ctx, calls } = recordingContext();
    drawStratum(ctx, scene([points]), [points], resolve, {
      focusMasks: [Uint8Array.from([1])],
    });

    const arcs = calls.filter((call) => call.name === "arc");
    expect(arcs.map((call) => [call.args[0], call.alpha])).toEqual([
      [2, 0.8 * 0.36],
      [3, 0.8 * 0.36],
      [1, 0.8],
    ]);
  });

  it("keeps an all-focused batch on the normal full-batch drawing path", () => {
    const opaque: PointsBatch = { ...points, alpha: 1 };
    const { ctx, calls } = recordingContext();
    drawStratum(ctx, scene([opaque]), [opaque], resolve, {
      focusMasks: [Uint8Array.from([1, 1, 1])],
    });

    expect(calls.filter((call) => call.name === "fill")).toHaveLength(1);
    expect(calls.filter((call) => call.name === "arc").map((call) => call.args[0])).toEqual([
      1, 2, 3,
    ]);
  });

  it("accepts the read-only renderer-neutral mask projection", () => {
    const { ctx, calls } = recordingContext();
    drawStratum(ctx, scene([points]), [points], resolve, {
      focusMasks: [
        {
          primitiveCount: 3,
          focusedCount: 1,
          isFocused: (index: number) => index === 2,
        },
      ],
      mutedAlpha: 0.5,
    });

    const arcs = calls.filter((call) => call.name === "arc");
    expect(arcs.map((call) => [call.args[0], call.alpha])).toEqual([
      [1, 0.4],
      [2, 0.4],
      [3, 0.8],
    ]);
  });

  it("addresses paths by subpath rather than vertex", () => {
    const { ctx, calls } = recordingContext();
    drawStratum(ctx, scene([paths]), [paths], resolve, {
      focusMasks: [Uint8Array.from([0, 1])],
      mutedAlpha: 0.4,
    });

    const starts = calls.filter((call) => call.name === "moveTo");
    expect(starts.map((call) => [call.args[0], call.alpha])).toEqual([
      [1, 0.4],
      [4, 1],
    ]);
  });

  it("applies subpath masks to filled areas", () => {
    const area: PathsBatch = {
      ...paths,
      fills: ["purple", "gold"],
      closed: true,
    };
    const { ctx, calls } = recordingContext();
    drawStratum(ctx, scene([area]), [area], resolve, {
      focusMasks: [Uint8Array.from([1, 0])],
      mutedAlpha: 0.2,
    });

    const starts = calls.filter((call) => call.name === "moveTo");
    expect(starts.map((call) => [call.args[0], call.alpha])).toEqual([
      [4, 0.2],
      [1, 1],
    ]);
    expect(calls.filter((call) => call.name === "fill").map((call) => call.alpha)).toEqual([
      0.2, 1,
    ]);
  });

  it("applies the same ordering to rects and segments", () => {
    const { ctx, calls } = recordingContext();
    const batches = [rects, segments];
    drawStratum(ctx, scene(batches), batches, resolve, {
      focusMasks: [Uint8Array.from([0, 1]), Uint8Array.from([1, 0])],
      mutedAlpha: 0.3,
    });

    const drawnRects = calls.filter((call) => call.name === "fillRect");
    expect(drawnRects.map((call) => [call.args[0], call.alpha])).toEqual([
      [1, 0.3],
      [4, 1],
    ]);
    const starts = calls.filter((call) => call.name === "moveTo");
    expect(starts.map((call) => [call.args[0], call.alpha])).toEqual([
      [4, 0.3],
      [1, 1],
    ]);
  });

  it("paints focused primitives after muted primitives across batches", () => {
    const { ctx, calls } = recordingContext();
    drawStratum(ctx, scene([points, rects]), [points, rects], resolve, {
      focusMasks: [Uint8Array.from([1, 0, 0]), Uint8Array.from([0, 1])],
      mutedAlpha: 0.25,
    });

    const focusedPoint = calls.findIndex(
      (call) => call.name === "arc" && call.args[0] === 1 && call.alpha === 0.8,
    );
    const mutedRect = calls.findIndex(
      (call) => call.name === "fillRect" && call.args[0] === 1 && call.alpha === 0.25,
    );
    expect(focusedPoint).toBeGreaterThan(mutedRect);
  });
});
