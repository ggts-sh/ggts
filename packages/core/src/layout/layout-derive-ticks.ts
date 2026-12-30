/** Tick derivation for band, temporal, and continuous layout axes. */
import { encodeKey } from "../scales/state.js";
import {
  getBandGuideRuntime,
  requireBandGuideRuntime,
  type BandTickEntry,
} from "./band-guide-registry.js";
import type { AxisGuidePlan } from "./temporal-guide.js";
import { deriveContinuousTicks } from "./continuous-ticks.js";
import type { TextMeasurer } from "./measure.js";
import type {
  AxisGuidePlanHint,
  Domain,
  LayoutInput,
  Tick,
  TickFormatter,
} from "./layout-types.js";

/** First-occurrence domain index by discrete identity (`encodeKey`, trainBand parity). O(D) build, O(1) lookup. */
export function firstDomainIndexByEncodeKey(
  rawCategories: readonly unknown[],
): (value: unknown) => number {
  const indexByKey = new Map<string, number>();
  for (let index = 0; index < rawCategories.length; index++) {
    const key = encodeKey(rawCategories[index]);
    if (!indexByKey.has(key)) indexByKey.set(key, index);
  }
  return (value: unknown): number => {
    try {
      return indexByKey.get(encodeKey(value)) ?? -1;
    } catch {
      return -1;
    }
  };
}

/** Resolve band tick entries: full domain or break-filtered domainIndex list. */
function resolveBandEntries(domain: Extract<Domain, { type: "band" }>): BandTickEntry[] {
  const rawCategories = domain.rawCategories ?? domain.categories;
  if (domain.breaks === undefined) {
    return domain.categories.map((value, domainIndex) => ({ value, domainIndex }));
  }
  const domainIndexOf = firstDomainIndexByEncodeKey(rawCategories);
  const entries: BandTickEntry[] = [];
  for (const value of domain.breaks) {
    const domainIndex = domainIndexOf(value);
    if (domainIndex < 0) continue;
    entries.push({ value, domainIndex });
  }
  return entries;
}

export interface AxisTicks {
  ticks: readonly Tick[];
  step: number;
  empty: boolean;
  guidePlan?: AxisGuidePlan;
  /** Measured band planner: orthogonal label extent it requires, px. */
  bandLabelBandHeight?: number;
  /** Measured band planner: along-axis overhang past the end-edge tick, px. */
  bandAlongOverhang?: number;
  /** Measured band planner: along-axis overhang past the start-edge tick, px. */
  bandLeftOverhang?: number;
  /** Measured band planner: resolved thinning (1 = every category labeled). */
  bandLabelEvery?: number;
}

export interface DeriveTicksContext {
  orient: "horizontal" | "vertical";
  extentPx: number;
  measurer: TextMeasurer;
  fontSize: number;
  marginCapPx: number;
  orthogonalMarginCapPx?: number;
  /** Chrome added after the label band; the planner subtracts it from the margin cap. */
  orthogonalChromePx?: number;
  quantum?: number;
  ellipsis?: string;
  /** Top-level band-axis collision override, resolved after scale-local guide settings. */
  bandCollision?: "auto" | "ellipsis" | "preserve";
  previousGuidePlan?: AxisGuidePlanHint;
}

function deriveBandTicks(
  domain: Extract<Domain, { type: "band" }>,
  format: TickFormatter | undefined,
  labelEvery: number,
  context: DeriveTicksContext,
): AxisTicks {
  // Resolve entries once for the measured planner and bare-domain fallback — O(D+K).
  const resolved = resolveBandEntries(domain);
  // Measured planner: contextual axes either orientation; bare vertical domains when registered.
  if (
    domain.band !== undefined ||
    (context.orient === "vertical" && getBandGuideRuntime() !== undefined)
  ) {
    return requireBandGuideRuntime().deriveTicks(domain, resolved, format, context);
  }
  const ticks = resolved.map(({ value, domainIndex }, index) => ({
    value,
    label: format ? format(value, NaN) : String(value),
    domainIndex,
    labeled: index % labelEvery === 0,
    ...(labelEvery > 1 && index % labelEvery !== 0 && { thinned: true }),
  }));
  return { ticks, step: NaN, empty: resolved.length === 0 };
}

export function deriveTicks(
  domain: Domain,
  requestedCount: number,
  format: TickFormatter | undefined,
  labelEvery: number,
  context: DeriveTicksContext,
): AxisTicks {
  if (domain.type === "band") {
    return deriveBandTicks(domain, format, labelEvery, context);
  }
  return deriveContinuousTicks(domain, requestedCount, format, context);
}

/**
 * Ticks of one axis. A band axis depends on its categories, its length, and the caps, but
 * not on the other axis, so panels with free y scales still share the labels of x. No later
 * step changes an axis that has a guide plan.
 */
export function deriveAxis(
  input: LayoutInput,
  aesthetic: "x" | "y",
  count: number,
  context: DeriveTicksContext,
): AxisTicks {
  const domain = input[aesthetic];
  const format = aesthetic === "x" ? input.formatX : input.formatY;
  const derive = () => deriveTicks(domain, count, format, 1, context);
  if (input.shareBandAxis === undefined || domain.type !== "band" || domain.band === undefined)
    return derive();
  const { extentPx, marginCapPx, orthogonalMarginCapPx, previousGuidePlan } = context;
  return input.shareBandAxis(
    {
      aesthetic,
      rawCategories: domain.rawCategories,
      extentPx,
      marginCapPx,
      orthogonalMarginCapPx,
      previousBandLabelMode: previousGuidePlan?.bandLabelMode,
    },
    derive,
  );
}
