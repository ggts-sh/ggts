/** Tick derivation for continuous and temporal layout axes. */
import { MIN_TEMPORAL_LABEL_GAP_PX } from "@ggts-sh/spec";

import type { CellValue } from "../table.js";
import { getTemporalRuntime } from "../temporal-runtime.js";
import type { AxisTicks, DeriveTicksContext } from "./layout-derive-ticks.js";
import type { Domain, Tick, TickFormatter } from "./layout-types.js";
import type { TextMeasurer } from "./measure.js";
import {
  defaultLogTickFormat,
  defaultTickFormat,
  linearTicks,
  logTicks,
  tickStep,
} from "./ticks.js";
import { defaultTimeTickFormat, timeTicks } from "./time.js";

type NumericTick = Tick & { value: number };

interface EndpointGeometry {
  min: number;
  max: number;
  orient: "horizontal" | "vertical";
  extentPx: number;
  measurer: TextMeasurer;
  fontSize: number;
  reverse: boolean;
}

interface EndpointOptions extends EndpointGeometry {
  explicit: boolean;
  includeEndpoints: boolean;
  makeEndpointTick: (value: number) => NumericTick;
}

interface EndpointMode {
  min: number;
  max: number;
  explicit: boolean;
  includeEndpoints: boolean;
  reverse: boolean;
}

function dedupeEndpointTicks(
  ticks: readonly NumericTick[],
  min: number,
  max: number,
): NumericTick[] {
  const seen = new Set<number>();
  const out: NumericTick[] = [];
  for (const tick of ticks) {
    if (tick.kind !== "minor" && (tick.value === min || tick.value === max)) {
      if (seen.has(tick.value)) continue;
      seen.add(tick.value);
    }
    out.push(tick);
  }
  return out;
}

function addMissingEndpoints(
  ticks: readonly NumericTick[],
  options: EndpointOptions,
): NumericTick[] {
  const { min, max, makeEndpointTick } = options;
  const hasMin = ticks.some((tick) => tick.kind !== "minor" && tick.value === min);
  const hasMax = ticks.some((tick) => tick.kind !== "minor" && tick.value === max);
  if (hasMin && hasMax) return [...ticks];
  const next = [...ticks];
  if (!hasMin) next.unshift(makeEndpointTick(min));
  if (max !== min && !hasMax) {
    let lastMajor = -1;
    for (let index = 0; index < next.length; index++) {
      if (next[index]!.kind !== "minor") lastMajor = index;
    }
    next.splice(lastMajor + 1, 0, makeEndpointTick(max));
  }
  return next;
}

function alongAxisExtent(label: string, geometry: EndpointGeometry): number {
  return geometry.orient === "horizontal"
    ? geometry.measurer.measureWidth(label, geometry.fontSize)
    : geometry.measurer.measureHeight(geometry.fontSize);
}

function keepEndpointClearTick(
  tick: NumericTick,
  geometry: EndpointGeometry,
  leftExtent: number,
  rightExtent: number,
): boolean {
  const { min, max } = geometry;
  if (tick.kind === "minor" || tick.value === min || tick.value === max) return true;
  if (!Number.isFinite(tick.value)) return true;
  const span = max - min;
  const fraction = span === 0 ? 0.5 : (tick.value - min) / span;
  const pos = (geometry.reverse ? 1 - fraction : fraction) * geometry.extentPx;
  const half = alongAxisExtent(tick.label, geometry) / 2;
  return (
    pos - half >= leftExtent + MIN_TEMPORAL_LABEL_GAP_PX &&
    pos + half <= geometry.extentPx - rightExtent - MIN_TEMPORAL_LABEL_GAP_PX
  );
}

function filterEndpointCollisions(
  ticks: readonly NumericTick[],
  geometry: EndpointGeometry,
): NumericTick[] {
  const { min, max } = geometry;
  const minTick = ticks.find((tick) => tick.kind !== "minor" && tick.value === min);
  const maxTick =
    max === min ? undefined : ticks.find((tick) => tick.kind !== "minor" && tick.value === max);
  if (minTick === undefined || maxTick === undefined) return [...ticks];
  const leftTick = geometry.reverse ? maxTick : minTick;
  const rightTick = geometry.reverse ? minTick : maxTick;
  const leftExtent = alongAxisExtent(leftTick.label, geometry);
  const rightExtent = alongAxisExtent(rightTick.label, geometry);
  return ticks.filter((tick) => keepEndpointClearTick(tick, geometry, leftExtent, rightExtent));
}

function markEndpointAnchors(
  ticks: readonly NumericTick[],
  min: number,
  max: number,
  reverse: boolean,
  enabled: boolean,
): NumericTick[] {
  if (!enabled || max === min) return [...ticks];
  return ticks.map((tick) => {
    if (tick.kind === "minor" || (tick.value !== min && tick.value !== max)) return tick;
    const left = reverse ? tick.value === max : tick.value === min;
    return { ...tick, labelAnchor: left ? ("start" as const) : ("end" as const) };
  });
}

function applyEndpointTicks(
  ticks: readonly NumericTick[],
  options: EndpointOptions,
): NumericTick[] {
  let next = dedupeEndpointTicks(ticks, options.min, options.max);
  if (options.includeEndpoints) {
    next = addMissingEndpoints(next, options);
    next = filterEndpointCollisions(next, options);
  }
  return markEndpointAnchors(
    next,
    options.min,
    options.max,
    options.reverse,
    options.explicit || options.includeEndpoints,
  );
}

function endpointMode(
  domain: Exclude<Domain, { type: "band" }>,
  min: number,
  max: number,
  explicit: boolean,
): EndpointMode {
  return {
    min,
    max,
    explicit,
    includeEndpoints: domain.includeEndpoints === true,
    reverse: domain.temporal?.config.reverse === true,
  };
}

function withEndpointTicks(
  values: readonly number[],
  fmt: (value: number) => string,
  mode: EndpointMode,
  context: DeriveTicksContext,
): NumericTick[] {
  const makeEndpointTick = (value: number): NumericTick => ({
    value,
    label: fmt(value),
    labeled: true,
  });
  return applyEndpointTicks(
    values.map((value) => makeEndpointTick(value)),
    {
      ...mode,
      orient: context.orient,
      extentPx: context.extentPx,
      measurer: context.measurer,
      fontSize: context.fontSize,
      makeEndpointTick,
    },
  );
}

function explicitTickFormatter(
  domain: Exclude<Domain, { type: "band" }>,
  format: TickFormatter | undefined,
  step: number,
): (value: number) => string {
  if (format !== undefined) return (value) => format(value, step);
  if (domain.type === "time") return defaultTimeTickFormat;
  if (domain.transform === "log10") return defaultLogTickFormat;
  return defaultTickFormat(step);
}

function deriveExplicitTicks(
  breaks: readonly number[],
  domain: Exclude<Domain, { type: "band" }>,
  min: number,
  max: number,
  format: TickFormatter | undefined,
  context: DeriveTicksContext,
): AxisTicks {
  const values = breaks.filter((v) => Number.isFinite(v) && v >= min && v <= max);
  const step = smallestGap(values);
  const fmt = explicitTickFormatter(domain, format, step);
  const ticks = withEndpointTicks(values, fmt, endpointMode(domain, min, max, true), context);
  return { ticks, step, empty: false };
}

function deriveLogTicks(
  domain: Exclude<Domain, { type: "band" }>,
  min: number,
  max: number,
  requestedCount: number,
  format: TickFormatter | undefined,
  context: DeriveTicksContext,
): AxisTicks {
  const values = logTicks(min, max, requestedCount);
  const fmt: (v: number) => string = format ? (v) => format(v, NaN) : defaultLogTickFormat;
  const ticks = withEndpointTicks(values, fmt, endpointMode(domain, min, max, false), context);
  return { ticks, step: NaN, empty: false };
}

function deriveSqrtTicks(
  domain: Exclude<Domain, { type: "band" }>,
  min: number,
  max: number,
  requestedCount: number,
  format: TickFormatter | undefined,
  context: DeriveTicksContext,
): AxisTicks {
  const lo = min < 0 ? 0 : Math.sqrt(min);
  const values = linearTicks(lo, Math.sqrt(max), requestedCount).map((t) => t * t);
  const step = smallestGap(values);
  const fmt: (v: number) => string = format ? (v) => format(v, step) : defaultTickFormat(step);
  const ticks = withEndpointTicks(values, fmt, endpointMode(domain, min, max, false), context);
  return { ticks, step, empty: ticks.length === 0 };
}

function deriveLinearTicks(
  domain: Exclude<Domain, { type: "band" }>,
  min: number,
  max: number,
  requestedCount: number,
  format: TickFormatter | undefined,
  context: DeriveTicksContext,
): AxisTicks {
  const values = linearTicks(min, max, requestedCount);
  const step = min === max ? 0 : tickStep(min, max, requestedCount);
  const fmt: (v: number) => string = format ? (v) => format(v, step) : defaultTickFormat(step);
  const ticks = withEndpointTicks(values, fmt, endpointMode(domain, min, max, false), context);
  return { ticks, step, empty: false };
}

function deriveTimeDomainTicks(
  domain: Extract<Domain, { type: "time" }>,
  min: number,
  max: number,
  requestedCount: number,
  format: TickFormatter | undefined,
  context: DeriveTicksContext,
): AxisTicks {
  const temporalRuntime = domain.temporal?.kind === undefined ? null : getTemporalRuntime();
  if (
    domain.temporal !== undefined &&
    domain.temporal.kind !== undefined &&
    temporalRuntime !== null
  ) {
    const plan = temporalRuntime.planAxis({
      aesthetic: domain.temporal.aesthetic,
      panelIndex: domain.temporal.panelIndex,
      domain: [min, max],
      kind: domain.temporal.kind,
      orient: context.orient,
      extentPx: context.extentPx,
      reverse: domain.temporal.config.reverse === true,
      measurer: context.measurer,
      fontSize: context.fontSize,
      marginCapPx: context.marginCapPx,
      ...(context.orthogonalMarginCapPx !== undefined && {
        orthogonalMarginCapPx: context.orthogonalMarginCapPx,
      }),
      ...(context.orthogonalChromePx !== undefined && {
        orthogonalChromePx: context.orthogonalChromePx,
      }),
      config: domain.temporal.config,
      ...(domain.breaks !== undefined && { breaks: domain.breaks }),
      ...(domain.temporal.sourceBreaks !== undefined && {
        sourceBreaks: domain.temporal.sourceBreaks,
      }),
      ...(context.previousGuidePlan?.interval !== undefined && {
        previousInterval: context.previousGuidePlan.interval,
      }),
    });
    const reverse = domain.temporal.config.reverse === true;
    const ticks = applyEndpointTicks(
      plan.ticks.map((tick) => ({
        value: tick.value as number,
        label: tick.label,
        fullLabel: tick.fullLabel,
        kind: tick.kind,
        labeled: tick.kind === "major" && tick.label !== "",
      })),
      {
        min,
        max,
        explicit: domain.breaks !== undefined,
        includeEndpoints: domain.includeEndpoints === true,
        orient: context.orient,
        extentPx: context.extentPx,
        measurer: context.measurer,
        fontSize: context.fontSize,
        reverse,
        makeEndpointTick: (value) => {
          const label = format ? format(value, NaN) : defaultTimeTickFormat(value);
          return { value, label, fullLabel: label, kind: "major", labeled: true };
        },
      },
    );
    const planChanged =
      ticks.length !== plan.ticks.length ||
      ticks.some((tick, index) => {
        const prior = plan.ticks[index];
        return (
          prior === undefined ||
          prior.value !== tick.value ||
          prior.label !== tick.label ||
          prior.fullLabel !== (tick.fullLabel ?? tick.label) ||
          prior.kind !== (tick.kind ?? "major")
        );
      });
    const endpointSourceBreaks =
      domain.temporal.config.breaks === "endpoints" ? domain.breaks : undefined;
    const guidePlan =
      planChanged || endpointSourceBreaks !== undefined
        ? Object.freeze({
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
          })
        : plan;
    return {
      ticks,
      step: NaN,
      empty: ticks.length === 0,
      guidePlan,
    };
  }
  const values = timeTicks(min, max, requestedCount).values;
  const fmt: (v: number) => string = format ? (v) => format(v, NaN) : defaultTimeTickFormat;
  const ticks = withEndpointTicks(values, fmt, endpointMode(domain, min, max, false), context);
  return {
    ticks,
    step: NaN,
    empty: false,
  };
}

export function deriveContinuousTicks(
  domain: Exclude<Domain, { type: "band" }>,
  requestedCount: number,
  format: TickFormatter | undefined,
  context: DeriveTicksContext,
): AxisTicks {
  const { min, max } = domain;
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { ticks: [], step: NaN, empty: true };
  }

  // Explicit breaks override derivation (out-of-domain breaks are dropped).
  // When the full temporal runtime is present, planAxis owns breaks for time
  // domains (sourceBreaks + measured labels). Without the runtime (lean
  // render entry), honor converted domain.breaks here so they are not
  // silently replaced by automatic timeTicks.
  const planTemporalGuides =
    domain.type === "time" && domain.temporal?.kind !== undefined && getTemporalRuntime() !== null;
  if (domain.breaks !== undefined && !planTemporalGuides) {
    return deriveExplicitTicks(domain.breaks, domain, min, max, format, context);
  }

  if (domain.type === "time") {
    // Full temporal guide planning needs the polyfill runtime. Lean
    // `@ggts-sh/core/render` still classifies ISO columns as temporal and
    // trains a time scale — fall through to timeTicks + formatTime instead of
    // throwing when planAxis is unavailable.
    return deriveTimeDomainTicks(domain, min, max, requestedCount, format, context);
  }
  // log10: decade-aware ticks selected on the semantic (positive) domain.
  if (domain.transform === "log10") {
    return deriveLogTicks(domain, min, max, requestedCount, format, context);
  }
  // sqrt: select ticks in transformed (sqrt) space, inverse-project to finite
  // semantic labels so spacing is even in pixels.
  if (domain.transform === "sqrt") {
    return deriveSqrtTicks(domain, min, max, requestedCount, format, context);
  }
  return deriveLinearTicks(domain, min, max, requestedCount, format, context);
}

function smallestGap(values: readonly number[]): number {
  let gap = 0;
  for (let i = 1; i < values.length; i++) {
    const d = Math.abs(values[i]! - values[i - 1]!);
    if (d > 0 && (gap === 0 || d < gap)) gap = d;
  }
  return gap;
}
