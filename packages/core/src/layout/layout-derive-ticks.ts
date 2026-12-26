/** Tick derivation for band, temporal, and continuous layout axes. */
import { encodeKey } from "../scales/state.js";
import type { CellValue } from "../table.js";
import type { AxisGuidePlan } from "./temporal-guide.js";
import { getBandAxisPlanner } from "./band-guide-registry.js";
import type { BandAxisPlan, BandGuideConfig } from "./band-guide-types.js";
import { deriveContinuousTicks } from "./continuous-ticks.js";
import type { TextMeasurer } from "./measure.js";
import { truncateToFit } from "./truncate.js";
import type {
  AxisGuidePlanHint,
  BandLayoutDomainContext,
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
function resolveBandEntries(
  domain: Extract<Domain, { type: "band" }>,
): { value: string | number; domainIndex: number }[] {
  const rawCategories = domain.rawCategories ?? domain.categories;
  if (domain.breaks === undefined) {
    return domain.categories.map((value, domainIndex) => ({ value, domainIndex }));
  }
  const domainIndexOf = firstDomainIndexByEncodeKey(rawCategories);
  const entries: { value: string | number; domainIndex: number }[] = [];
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

/** Assemble an AxisGuidePlan from a measured band plan (mirrors planBasicAxis). */
function bandGuidePlan(
  plan: BandAxisPlan,
  context: BandLayoutDomainContext,
  rawCategories: readonly unknown[],
): AxisGuidePlan {
  const reverse = context.config.reverse === true;
  return Object.freeze({
    type: "axis" as const,
    id: `axis:${context.aesthetic}:panel:${String(context.panelIndex)}`,
    aesthetic: context.aesthetic,
    panelIndex: context.panelIndex,
    scaleType: "band" as const,
    transform: "identity" as const,
    temporalKind: null,
    // Reuse frozen scale.rawDomain across fixed-scale facet panels (#1340).
    domain: Object.isFrozen(rawCategories)
      ? (rawCategories as readonly CellValue[])
      : Object.freeze(rawCategories.map((value) => value as CellValue)),
    direction: reverse ? ("descending" as const) : ("ascending" as const),
    source: context.config.breaks === undefined ? ("automatic" as const) : ("explicit" as const),
    interval: null,
    locale: null,
    timezone: null,
    ticks: Object.freeze(
      plan.ticks.map((tick) =>
        Object.freeze({
          value: rawCategories[tick.domainIndex] as CellValue,
          label: tick.labeled ? tick.label : "",
          fullLabel: tick.fullLabel,
          kind: "major" as const,
        }),
      ),
    ),
    ...(Array.isArray(context.config.breaks) && {
      sourceBreaks: Object.freeze(context.config.breaks.slice() as CellValue[]),
    }),
    overlap: plan.overlap,
    marginOverflow: plan.marginOverflow,
    degraded: Object.freeze([...plan.degraded]),
    bandLabelMode: plan.mode,
    bandLabelAngle: plan.angle,
    bandLabelBandHeight: plan.labelBandHeight,
    ...(plan.authorPinned === true && { bandLabelAuthorPinned: true }),
  });
}

function bandGuideConfig(value: unknown): BandGuideConfig | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value) || "type" in value)
    return undefined;
  return value;
}

function requireBandAxisPlanner(): NonNullable<ReturnType<typeof getBandAxisPlanner>> {
  const plan = getBandAxisPlanner();
  if (plan === undefined) {
    throw new Error(
      `Band axis guide is not registered in this build. Call registerBandGuide() from @ggts-sh/core/headless/register once at startup, or registerBasic() from @ggts-sh/core.`,
    );
  }
  return plan;
}

function bandPlannerCaps(context: DeriveTicksContext): {
  marginCapPx: number;
  orthogonalMarginCapPx: number;
} {
  const vertical = context.orient === "vertical";
  const orthogonalCap = vertical
    ? context.marginCapPx
    : (context.orthogonalMarginCapPx ?? context.marginCapPx);
  return {
    marginCapPx: vertical
      ? (context.orthogonalMarginCapPx ?? context.marginCapPx)
      : context.marginCapPx,
    orthogonalMarginCapPx: Math.max(1, orthogonalCap - (context.orthogonalChromePx ?? 0)),
  };
}

function ellipsizeBandPlan(
  plan: BandAxisPlan,
  categoryCount: number,
  context: DeriveTicksContext,
): BandAxisPlan {
  const maxLabelWidth = Math.max(1, context.extentPx / Math.max(1, categoryCount));
  return {
    ...plan,
    mode: "single-line",
    angle: 0,
    ticks: plan.ticks.map((plannedTick) => {
      const { angle: _angle, lines: _lines, ...tick } = plannedTick;
      return {
        ...tick,
        label: tick.labeled
          ? truncateToFit(
              tick.fullLabel,
              maxLabelWidth,
              context.measurer,
              context.fontSize,
              context.ellipsis ?? "…",
            )
          : "",
      };
    }),
    labelEvery: 1,
    labelBandHeight: context.measurer.measureHeight(context.fontSize),
    alongOverhang: 0,
    leftOverhang: 0,
    overlap: false,
    marginOverflow: false,
    degraded: [],
    authorPinned: true,
  };
}

/** Restore uncapped labels and remove the planner's end-cap diagnostic. */
function sanitizePreserveBandPlan(plan: BandAxisPlan): BandAxisPlan {
  return {
    ...plan,
    ticks: plan.ticks.map((tick) => ({
      ...tick,
      label: tick.labeled ? tick.fullLabel : "",
    })),
    alongOverhang: 0,
    leftOverhang: 0,
    marginOverflow: false,
    degraded: plan.degraded.filter((code) => code !== "band-label-margin-overflow"),
    authorPinned: true,
  };
}

function deriveHiddenBandTicks(
  domain: Extract<Domain, { type: "band" }>,
  rawCategories: readonly unknown[],
  resolved: readonly { value: string | number; domainIndex: number }[],
  guide: BandGuideConfig,
  format: TickFormatter | undefined,
  context: DeriveTicksContext,
): AxisTicks {
  const band = domain.band!;
  const plan = requireBandAxisPlanner()({
    aesthetic: band.aesthetic,
    panelIndex: band.panelIndex,
    categoryCount: domain.categories.length,
    entries: resolved.map(({ value, domainIndex }) => ({
      value,
      label: format ? format(value, NaN) : String(value),
      domainIndex,
    })),
    orient: context.orient,
    extentPx: context.extentPx,
    reverse: band.config.reverse === true,
    measurer: context.measurer,
    fontSize: context.fontSize,
    marginCapPx: context.marginCapPx,
    orthogonalMarginCapPx: Math.max(
      1,
      (context.orthogonalMarginCapPx ?? context.marginCapPx) - (context.orthogonalChromePx ?? 0),
    ),
    ...(context.quantum !== undefined && { quantum: context.quantum }),
    ...(context.ellipsis !== undefined && { ellipsis: context.ellipsis }),
    previousMode: context.previousGuidePlan?.bandLabelMode ?? null,
    config: guide,
  });
  const ticks: Tick[] = plan.ticks.map((tick) => ({
    value: tick.value,
    label: tick.label,
    fullLabel: tick.fullLabel,
    domainIndex: tick.domainIndex,
    labeled: false,
  }));
  return {
    ticks,
    step: NaN,
    empty: plan.ticks.length === 0,
    guidePlan: bandGuidePlan(plan, band, rawCategories),
    bandLabelBandHeight: 0,
    bandAlongOverhang: 0,
    bandLeftOverhang: 0,
    bandLabelEvery: 1,
  };
}

function deriveBandTicks(
  domain: Extract<Domain, { type: "band" }>,
  requestedCount: number,
  format: TickFormatter | undefined,
  labelEvery: number,
  context: DeriveTicksContext,
): AxisTicks {
  const rawCategories = domain.rawCategories ?? domain.categories;
  // Resolve entries once for the measured planner and bare-domain fallback — O(D+K).
  const resolved = resolveBandEntries(domain);
  const guide = bandGuideConfig(domain.band?.config.guide);
  // mode:off must apply before the measured branch in either orientation.
  if (domain.band !== undefined && guide?.mode === "off") {
    return deriveHiddenBandTicks(domain, rawCategories, resolved, guide, format, context);
  }
  // Measured planner: contextual axes either orientation; bare vertical domains when registered.
  if (
    domain.band !== undefined ||
    (context.orient === "vertical" && getBandAxisPlanner() !== undefined)
  ) {
    const band = domain.band ?? {
      aesthetic: "y" as const,
      panelIndex: 0,
      config: { type: "band" as const },
    };
    // "preserve" renders single-line labels downstream, so its guide plan must match.
    const resolvedGuide =
      context.bandCollision === "ellipsis" || context.bandCollision === "preserve"
        ? { ...guide, mode: "single" as const }
        : guide;
    const planned = requireBandAxisPlanner()({
      aesthetic: band.aesthetic,
      panelIndex: band.panelIndex,
      categoryCount: domain.categories.length,
      entries: resolved.map(({ value, domainIndex }) => ({
        value,
        label: format ? format(value, NaN) : String(value),
        domainIndex,
      })),
      orient: context.orient,
      extentPx: context.extentPx,
      reverse: band.config.reverse === true,
      measurer: context.measurer,
      fontSize: context.fontSize,
      ...bandPlannerCaps(context),
      ...(context.quantum !== undefined && { quantum: context.quantum }),
      ...(context.ellipsis !== undefined && { ellipsis: context.ellipsis }),
      previousMode: context.previousGuidePlan?.bandLabelMode ?? null,
      // Top-level collision presentation overrides the scale-local layout pin.
      ...(resolvedGuide === undefined ? {} : { config: resolvedGuide }),
    });
    const plan =
      context.bandCollision === "ellipsis" && context.orient === "horizontal"
        ? ellipsizeBandPlan(planned, domain.categories.length, context)
        : context.bandCollision === "preserve"
          ? sanitizePreserveBandPlan(planned)
          : planned;
    const ticks: Tick[] = plan.ticks.map((tick) => ({
      value: tick.value,
      label: tick.label,
      fullLabel: tick.fullLabel,
      domainIndex: tick.domainIndex,
      labeled: tick.labeled,
      ...(plan.labelEvery > 1 && !tick.labeled && { thinned: true }),
      ...(tick.lines !== undefined && { lines: tick.lines }),
      ...(tick.angle !== undefined && { angle: tick.angle }),
    }));
    return {
      ticks,
      step: NaN,
      empty: plan.ticks.length === 0,
      guidePlan: bandGuidePlan(plan, band, rawCategories),
      bandLabelBandHeight: plan.labelBandHeight,
      bandAlongOverhang: plan.alongOverhang,
      bandLeftOverhang: plan.leftOverhang,
      bandLabelEvery: plan.labelEvery,
    };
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
    return deriveBandTicks(domain, requestedCount, format, labelEvery, context);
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
