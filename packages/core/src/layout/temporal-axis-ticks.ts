/** Planned temporal axis ticks. This code runs only with an installed temporal runtime. */
import type { CellValue } from "../table.js";
import type { TemporalRuntime } from "../temporal-runtime.js";
import { endpointMode, finalizeEndpointTicks, type NumericTick } from "./continuous-ticks.js";
import type { GuideDegradedCode } from "./guide-degraded-codes.js";
import type { AxisGuidePlan } from "./guide-plan-types.js";
import type { AxisTicks, DeriveTicksContext } from "./layout-derive-ticks.js";
import type { Domain, TickFormatter } from "./layout-types.js";
import {
  evaluateTemporalTicks,
  type TemporalTickMeasurementInput,
} from "./temporal-tick-measure.js";
import { defaultTimeTickFormat } from "./time.js";

type TimeDomain = Extract<Domain, { type: "time" }>;
type DomainTemporal = NonNullable<TimeDomain["temporal"]>;
type PlannedTemporal = DomainTemporal & { kind: NonNullable<DomainTemporal["kind"]> };

function recomputeGuidePlan(
  plan: AxisGuidePlan,
  ticks: readonly NumericTick[],
  measurement: TemporalTickMeasurementInput,
  endpointSourceBreaks: readonly number[] | undefined,
): AxisGuidePlan {
  const measured = evaluateTemporalTicks(
    ticks.filter((tick) => tick.kind !== "minor"),
    measurement,
  );
  const outside = plan.degraded.includes("temporal-break-outside-domain");
  const degraded: GuideDegradedCode[] = [];
  if (measured.overlap) degraded.push("temporal-label-overlap");
  if (measured.marginOverflow) degraded.push("temporal-label-margin-overflow");
  if (outside) degraded.push("temporal-break-outside-domain");
  return Object.freeze({
    ...plan,
    ...(endpointSourceBreaks !== undefined && {
      sourceBreaks: Object.freeze([...endpointSourceBreaks] as CellValue[]),
    }),
    ticks: Object.freeze(
      ticks.map((tick) =>
        Object.freeze({
          value: tick.value,
          label: tick.label,
          fullLabel: tick.fullLabel ?? tick.label,
          kind: tick.kind ?? ("major" as const),
        }),
      ),
    ),
    overlap: measured.overlap,
    marginOverflow: measured.marginOverflow,
    degraded: Object.freeze(degraded),
  });
}

export function deriveTemporalAxisTicks(
  runtime: TemporalRuntime,
  domain: TimeDomain,
  temporal: PlannedTemporal,
  format: TickFormatter | undefined,
  context: DeriveTicksContext,
): AxisTicks {
  const { min, max } = domain;
  const mode = endpointMode(domain, min, max, domain.breaks !== undefined);
  const measurement: TemporalTickMeasurementInput = {
    domain: [min, max],
    orient: context.orient,
    extentPx: context.extentPx,
    reverse: mode.reverse,
    measurer: context.measurer,
    fontSize: context.fontSize,
    marginCapPx: context.marginCapPx,
    ...(context.orthogonalMarginCapPx !== undefined && {
      orthogonalMarginCapPx: context.orthogonalMarginCapPx,
    }),
    ...(context.orthogonalChromePx !== undefined && {
      orthogonalChromePx: context.orthogonalChromePx,
    }),
  };
  const plan = runtime.planAxis({
    aesthetic: temporal.aesthetic,
    panelIndex: temporal.panelIndex,
    kind: temporal.kind,
    ...measurement,
    config: temporal.config,
    ...(domain.breaks !== undefined && { breaks: domain.breaks }),
    ...(temporal.sourceBreaks !== undefined && { sourceBreaks: temporal.sourceBreaks }),
    ...(context.previousGuidePlan?.interval !== undefined && {
      previousInterval: context.previousGuidePlan.interval,
    }),
  });
  const ticks = finalizeEndpointTicks(
    plan.ticks.map((tick) => ({
      value: tick.value as number,
      label: tick.label,
      fullLabel: tick.fullLabel,
      kind: tick.kind,
      labeled: tick.kind === "major" && tick.label !== "",
    })),
    mode,
    context,
    (value) => {
      const label = format ? format(value, NaN) : defaultTimeTickFormat(value);
      return { value, label, fullLabel: label, kind: "major", labeled: true };
    },
  );
  const endpointSourceBreaks = temporal.config.breaks === "endpoints" ? domain.breaks : undefined;
  return {
    ticks,
    step: NaN,
    empty: ticks.length === 0,
    guidePlan: recomputeGuidePlan(plan, ticks, measurement, endpointSourceBreaks),
  };
}
