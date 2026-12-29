/**
 * Neutral internal module for facet axis sharing: multi-part identity
 * memoization (distinguishing -0 from +0), domain-keyed free-scale
 * deduplication, unstamped margin-plan hints vs stamped per-panel guide plans,
 * and immutable shared tick arrays.
 */
import type { AxisGuidePlan } from "../layout/guide-plan-types.js";
import type { AxisTicks } from "../layout/layout-derive-ticks.js";
import type {
  AxisGuidePlanHint,
  Margins,
  PassResult,
  ShareBandAxis,
  Tick,
} from "../layout/layout-types.js";
import type { PositionScale } from "../scales/train.js";

import { memoByParts } from "./memo-by-parts.js";

export interface AxisGuidePlanHints {
  readonly x?: AxisGuidePlanHint;
  readonly y?: AxisGuidePlanHint;
}

interface FacetMarginCacheEntry {
  readonly margins: Margins;
  readonly guidePlanHints: AxisGuidePlanHints;
}

export interface FacetAxisSharing {
  readonly shareBandAxis: ShareBandAxis;
  readonly memoLayoutMargins: (
    h: PositionScale,
    v: PositionScale,
    width: number,
    height: number,
    compute: () => FacetMarginCacheEntry,
  ) => FacetMarginCacheEntry;
  readonly memoPass: (
    h: PositionScale,
    v: PositionScale,
    panelW: number,
    panelH: number,
    previousHints: AxisGuidePlanHints,
    compute: () => PassResult,
  ) => PassResult;
}

function scaleDomainParts(scale: PositionScale): readonly unknown[] {
  return scale.type === "band"
    ? [scale.type, ...scale.rawDomain]
    : [scale.type, scale.transform, ...scale.transformedDomain, ...scale.evidenceTransformedDomain];
}

/**
 * Returns `scale`, or an earlier scale with an identical domain (including -0).
 * Seeds `fixed` so free panels matching the fixed scale reuse it.
 */
export function createFreeScaleDeduper(
  fixed: PositionScale,
): (scale: PositionScale) => PositionScale {
  const once = memoByParts<PositionScale>();
  const reuse = (scale: PositionScale) => once(scaleDomainParts(scale), () => scale);
  reuse(fixed);
  return reuse;
}

function isTickFrozen(tick: Tick): boolean {
  return Object.isFrozen(tick) && (tick.lines === undefined || Object.isFrozen(tick.lines));
}

function freezeTick(tick: Tick): Tick {
  if (isTickFrozen(tick)) return tick;
  const lines =
    tick.lines !== undefined && !Object.isFrozen(tick.lines)
      ? Object.freeze([...tick.lines])
      : tick.lines;
  return Object.freeze({
    ...tick,
    ...(lines !== undefined && { lines }),
  });
}

/** Returns an immutable frozen copy of `ticks`, or `ticks` if already deeply frozen. */
function freezeTicks(ticks: readonly Tick[]): readonly Tick[] {
  if (Object.isFrozen(ticks) && ticks.every((tick) => isTickFrozen(tick))) return ticks;
  return Object.freeze(ticks.map((tick) => freezeTick(tick)));
}

function freezeAxisTicks(axis: AxisTicks): AxisTicks {
  const ticks = freezeTicks(axis.ticks);
  if (Object.isFrozen(axis) && ticks === axis.ticks) return axis;
  return Object.freeze({ ...axis, ticks });
}

function freezePassResult(run: PassResult): PassResult {
  return Object.freeze({
    ...run,
    x: Object.freeze({ ...run.x, ticks: freezeTicks(run.x.ticks) }),
    y: Object.freeze({ ...run.y, ticks: freezeTicks(run.y.ticks) }),
  });
}

/** Strips panel identity so cached margin-pass hints only carry monotonic mode/interval state. */
function unstampedGuidePlanHint(plan: AxisGuidePlan): AxisGuidePlanHint {
  return Object.freeze({
    scaleType: plan.scaleType,
    ...(plan.bandLabelMode !== undefined && { bandLabelMode: plan.bandLabelMode }),
    interval: plan.interval,
  });
}

export function unstampedGuidePlanHints(run: {
  readonly x: { readonly guidePlan?: AxisGuidePlan };
  readonly y: { readonly guidePlan?: AxisGuidePlan };
}): AxisGuidePlanHints {
  return Object.freeze({
    ...(run.x.guidePlan !== undefined && { x: unstampedGuidePlanHint(run.x.guidePlan) }),
    ...(run.y.guidePlan !== undefined && { y: unstampedGuidePlanHint(run.y.guidePlan) }),
  });
}

/** Stamps `panelIndex` and `id` onto a shared guide plan when needed. */
function stampGuidePlanForPanel(plan: AxisGuidePlan, panelIndex: number): AxisGuidePlan {
  if (plan.panelIndex === panelIndex) return plan;
  return Object.freeze({
    ...plan,
    id: `axis:${plan.aesthetic}:panel:${String(panelIndex)}`,
    panelIndex,
  });
}

/** Returns `run` with x/y guide plans stamped for `panelIndex`, preserving shared frozen ticks. */
export function stampPassGuidePlans(run: PassResult, panelIndex: number): PassResult {
  const x = run.x.guidePlan;
  const y = run.y.guidePlan;
  return {
    ...run,
    x: x === undefined ? run.x : { ...run.x, guidePlan: stampGuidePlanForPanel(x, panelIndex) },
    y: y === undefined ? run.y : { ...run.y, guidePlan: stampGuidePlanForPanel(y, panelIndex) },
  };
}

/** Creates one facet layout run's sharing caches. */
export function createFacetAxisSharing(): FacetAxisSharing {
  const bandOnce = memoByParts<AxisTicks>();
  const marginOnce = memoByParts<FacetMarginCacheEntry>();
  const passOnce = memoByParts<PassResult>();
  return {
    shareBandAxis: (key, compute) =>
      bandOnce(
        [
          key.aesthetic,
          key.rawCategories,
          key.extentPx,
          key.marginCapPx,
          key.orthogonalMarginCapPx,
          key.previousBandLabelMode,
        ],
        () => freezeAxisTicks(compute()),
      ),
    memoLayoutMargins: (h, v, width, height, compute) => marginOnce([h, v, width, height], compute),
    memoPass: (h, v, panelW, panelH, previousHints, compute) =>
      passOnce([h, v, panelW, panelH, previousHints], () => freezePassResult(compute())),
  };
}
