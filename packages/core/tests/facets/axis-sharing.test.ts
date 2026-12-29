/**
 * Unit tests for FacetAxisSharing: free-scale deduplication (-0 safety),
 * independent per-axis radial scale memoization, unstamped margin hints vs
 * stamped per-panel guide plans, and immutable shared tick arrays.
 */
import { describe, expect, it } from "bun:test";

import { remapRadialPanelScales } from "../../src/pipeline/coord-polar-scales.ts";
import {
  createFacetAxisSharing,
  createFreeScaleDeduper,
  stampPassGuidePlans,
  unstampedGuidePlanHints,
} from "../../src/pipeline/facet-axis-sharing.ts";
import type { AxisGuidePlan } from "../../src/layout/guide-plan-types.ts";
import type { PassResult, Tick } from "../../src/layout/layout-types.ts";
import type { AxisTicks } from "../../src/layout/layout-derive-ticks.ts";
import { trainBand, trainLinear } from "../../src/scales/train.ts";

function sampleGuidePlan(panelIndex: number, aesthetic: "x" | "y" = "x"): AxisGuidePlan {
  return Object.freeze({
    type: "axis" as const,
    id: `axis:${aesthetic}:panel:${String(panelIndex)}`,
    aesthetic,
    panelIndex,
    scaleType: "band" as const,
    transform: "identity" as const,
    temporalKind: null,
    domain: Object.freeze(["a", "b"]),
    direction: "ascending" as const,
    source: "automatic" as const,
    interval: "1 month",
    locale: null,
    timezone: null,
    ticks: Object.freeze([]),
    overlap: false,
    marginOverflow: false,
    degraded: Object.freeze([]),
    bandLabelMode: "wrapped" as const,
  });
}

describe("FacetAxisSharing", () => {
  it("keeps +0 and -0 distinct in domain-keyed free-scale deduplication", () => {
    const fixed = trainBand([[0, 1]]);
    const sameAsFixed = trainBand([[0, 1]]);
    const negativeZero = trainBand([[-0, 1]]);
    const negativeZeroAgain = trainBand([[-0, 1]]);

    const dedupe = createFreeScaleDeduper(fixed);
    expect(dedupe(sameAsFixed)).toBe(fixed);
    expect(dedupe(negativeZero)).toBe(negativeZero);
    expect(dedupe(negativeZero)).not.toBe(fixed);
    expect(dedupe(negativeZeroAgain)).toBe(negativeZero);
  });

  it("memoizes radial x and y scales independently so free_y keeps shared x identity", () => {
    const sharedX = trainLinear([new Float64Array([0, 10])]).scale;
    const y0 = trainLinear([new Float64Array([0, 100])]).scale;
    const y1 = trainLinear([new Float64Array([0, 500])]).scale;

    const remapped = remapRadialPanelScales(
      [
        { x: sharedX, y: y0 },
        { x: sharedX, y: y1 },
      ],
      { expand: false },
    );

    expect(remapped[0]!.x).toBe(remapped[1]!.x);
    expect(remapped[0]!.y).not.toBe(remapped[1]!.y);
    expect(remapped[0]!.x.domain).toEqual([0, 10]);
    expect(remapped[0]!.y.domain).toEqual([0, 100]);
    expect(remapped[1]!.y.domain).toEqual([0, 500]);
  });

  it("memoizes radial y independently under free_x and respects theta/limits", () => {
    const x0 = trainLinear([new Float64Array([0, 10])]).scale;
    const x1 = trainLinear([new Float64Array([0, 20])]).scale;
    const sharedY = trainLinear([new Float64Array([0, 100])]).scale;

    const remapped = remapRadialPanelScales(
      [
        { x: x0, y: sharedY },
        { x: x1, y: sharedY },
      ],
      { theta: "y", expand: false, thetaLimits: [10, 90], rLimits: [0, 15] },
    );

    expect(remapped[0]!.y).toBe(remapped[1]!.y);
    expect(remapped[0]!.x).not.toBe(remapped[1]!.x);
    expect(remapped[0]!.y.domain).toEqual([10, 90]);
    expect(remapped[0]!.x.domain).toEqual([0, 15]);
  });

  it("strips panel identity from margin hints and stamps guide plans per panel", () => {
    const rawPlan = sampleGuidePlan(0, "x");
    const hints = unstampedGuidePlanHints({ x: { guidePlan: rawPlan }, y: {} });

    expect(hints.x).toEqual({
      scaleType: "band",
      bandLabelMode: "wrapped",
      interval: "1 month",
    });
    expect("panelIndex" in hints.x!).toBe(false);
    expect("id" in hints.x!).toBe(false);
    expect(Object.isFrozen(hints)).toBe(true);
    expect(Object.isFrozen(hints.x)).toBe(true);

    const run: PassResult = {
      margins: { top: 4, right: 4, bottom: 16, left: 12 },
      x: {
        ticks: [{ value: "a", label: "a", labeled: true, lines: ["a"] }],
        labelEvery: 1,
        truncated: false,
        guidePlan: rawPlan,
      },
      y: { ticks: [], labelEvery: 1, truncated: false },
      degradations: [],
    };
    const panelZero = stampPassGuidePlans(run, 0);
    const panelTwo = stampPassGuidePlans(run, 2);

    expect(panelZero.x.guidePlan).toBe(rawPlan);
    expect(panelTwo.x.guidePlan?.panelIndex).toBe(2);
    expect(panelTwo.x.guidePlan?.id).toBe("axis:x:panel:2");
    expect(rawPlan.panelIndex).toBe(0);
  });

  it("freezes shared tick arrays, tick objects, and line arrays across cache hits", () => {
    const sharing = createFacetAxisSharing();
    const mutableLines = ["alpha"];
    const mutableTicks: Tick[] = [{ value: "a", label: "a", labeled: true, lines: mutableLines }];
    let derivations = 0;
    const key = {
      aesthetic: "x" as const,
      rawCategories: ["a"],
      extentPx: 120,
      marginCapPx: 40,
      orthogonalMarginCapPx: 60,
      previousBandLabelMode: undefined,
    };
    const first = sharing.shareBandAxis(key, (): AxisTicks => {
      derivations++;
      return { ticks: mutableTicks, step: NaN, empty: false };
    });
    const second = sharing.shareBandAxis(key, (): AxisTicks => {
      derivations++;
      return { ticks: [], step: NaN, empty: true };
    });

    expect(derivations).toBe(1);
    expect(second).toBe(first);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.ticks)).toBe(true);
    expect(Object.isFrozen(first.ticks[0])).toBe(true);
    expect(Object.isFrozen(first.ticks[0]!.lines)).toBe(true);

    // Mutating the caller's original arrays must not alter cached ticks.
    mutableLines.push("mutated");
    mutableTicks.push({ value: "b", label: "b", labeled: true });
    expect(first.ticks).toHaveLength(1);
    expect(first.ticks[0]!.lines).toEqual(["alpha"]);
    expect(() => {
      (first.ticks as Tick[]).push({ value: "c", label: "c", labeled: true });
    }).toThrow(TypeError);

    // Re-running memoPass with already-frozen ticks reuses the same array reference.
    const cachedRun = sharing.memoPass(
      trainLinear([new Float64Array([0, 10])]).scale,
      trainLinear([new Float64Array([0, 10])]).scale,
      120,
      80,
      {},
      () => ({
        margins: { top: 4, right: 4, bottom: 16, left: 12 },
        x: { ticks: first.ticks, labelEvery: 1, truncated: false },
        y: { ticks: [], labelEvery: 1, truncated: false },
        degradations: [],
      }),
    );
    expect(cachedRun.x.ticks).toBe(first.ticks);
  });
});
