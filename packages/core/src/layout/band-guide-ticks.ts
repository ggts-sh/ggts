/** Ticks and guide plan of a band axis, measured by the band-axis planner. */
import type { CellValue } from "../table.js";
import { planBandAxis } from "./band-guide.js";
import type { BandTickEntry } from "./band-guide-registry.js";
import type { BandAxisPlan, BandGuideConfig } from "./band-guide-types.js";
import type { AxisGuidePlan } from "./guide-plan-types.js";
import type { AxisTicks, DeriveTicksContext } from "./layout-derive-ticks.js";
import type { BandLayoutDomainContext, Domain, Tick, TickFormatter } from "./layout-types.js";
import { truncateToFit } from "./truncate.js";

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
  resolved: readonly BandTickEntry[],
  guide: BandGuideConfig,
  format: TickFormatter | undefined,
  context: DeriveTicksContext,
): AxisTicks {
  const band = domain.band!;
  const plan = planBandAxis({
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

export function deriveMeasuredBandTicks(
  domain: Extract<Domain, { type: "band" }>,
  resolved: readonly BandTickEntry[],
  format: TickFormatter | undefined,
  context: DeriveTicksContext,
): AxisTicks {
  const rawCategories = domain.rawCategories ?? domain.categories;
  const guide = bandGuideConfig(domain.band?.config.guide);
  // mode:off must apply before the measured branch in either orientation.
  if (domain.band !== undefined && guide?.mode === "off") {
    return deriveHiddenBandTicks(domain, rawCategories, resolved, guide, format, context);
  }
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
  const planned = planBandAxis({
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
