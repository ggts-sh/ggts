/** Tick derivation for continuous and temporal layout axes. */
import { MIN_TEMPORAL_LABEL_GAP_PX } from "@ggts-sh/spec/internal";

import { scaleTransform } from "../scales/transform.js";
import { getTemporalRuntime } from "../temporal-runtime.js";
import { requireTemporalSupport } from "../temporal-support-registry.js";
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

export type NumericTick = Tick & { value: number };

interface EndpointMode {
  min: number;
  max: number;
  explicit: boolean;
  includeEndpoints: boolean;
  reverse: boolean;
  project: (value: number) => number;
}

interface EndpointGeometry extends EndpointMode {
  orient: "horizontal" | "vertical";
  extentPx: number;
  measurer: TextMeasurer;
  fontSize: number;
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
  ticks: NumericTick[],
  min: number,
  max: number,
  makeEndpointTick: (value: number) => NumericTick,
): NumericTick[] {
  const hasMin = ticks.some((tick) => tick.kind !== "minor" && tick.value === min);
  const hasMax = ticks.some((tick) => tick.kind !== "minor" && tick.value === max);
  if (hasMin && hasMax) return ticks;
  const next = [...ticks];
  const added = new Set<number>();
  if (!hasMin) {
    added.add(min);
    next.unshift(makeEndpointTick(min));
  }
  if (max !== min && !hasMax) {
    added.add(max);
    let lastMajor = -1;
    for (let index = 0; index < next.length; index++) {
      if (next[index]!.kind !== "minor") lastMajor = index;
    }
    next.splice(lastMajor + 1, 0, makeEndpointTick(max));
  }
  return added.size === 0
    ? next
    : next.filter((tick) => tick.kind !== "minor" || !added.has(tick.value));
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
  const { min, max, reverse, extentPx, project } = geometry;
  if (tick.kind === "minor" || tick.value === min || tick.value === max) return true;
  if (!Number.isFinite(tick.value)) return true;
  const lo = project(min);
  const span = project(max) - lo;
  const fraction = span === 0 ? 0.5 : (project(tick.value) - lo) / span;
  const pos = (reverse ? 1 - fraction : fraction) * extentPx;
  const half = alongAxisExtent(tick.label, geometry) / 2;
  return (
    pos - half >= leftExtent + MIN_TEMPORAL_LABEL_GAP_PX &&
    pos + half <= extentPx - rightExtent - MIN_TEMPORAL_LABEL_GAP_PX
  );
}

function filterEndpointCollisions(ticks: NumericTick[], geometry: EndpointGeometry): NumericTick[] {
  const { min, max, reverse } = geometry;
  const minTick = ticks.find((tick) => tick.kind !== "minor" && tick.value === min);
  const maxTick =
    max === min ? undefined : ticks.find((tick) => tick.kind !== "minor" && tick.value === max);
  if (minTick === undefined || maxTick === undefined) return ticks;
  const leftTick = reverse ? maxTick : minTick;
  const rightTick = reverse ? minTick : maxTick;
  const leftExtent = alongAxisExtent(leftTick.label, geometry);
  const rightExtent = alongAxisExtent(rightTick.label, geometry);
  return ticks.filter((tick) => keepEndpointClearTick(tick, geometry, leftExtent, rightExtent));
}

function markEndpointAnchors(
  ticks: NumericTick[],
  min: number,
  max: number,
  reverse: boolean,
  enabled: boolean,
): NumericTick[] {
  if (!enabled || max === min) return ticks;
  return ticks.map((tick) => {
    if (tick.kind === "minor" || (tick.value !== min && tick.value !== max)) return tick;
    const left = reverse ? tick.value === max : tick.value === min;
    return { ...tick, labelAnchor: left ? ("start" as const) : ("end" as const) };
  });
}

export function finalizeEndpointTicks(
  ticks: NumericTick[],
  mode: EndpointMode,
  context: DeriveTicksContext | undefined,
  makeEndpointTick: (value: number) => NumericTick,
): NumericTick[] {
  if (context === undefined) return ticks;
  const { min, max, explicit, includeEndpoints, reverse } = mode;
  let next = includeEndpoints || min === max ? dedupeEndpointTicks(ticks, min, max) : ticks;
  if (includeEndpoints) {
    const geometry: EndpointGeometry = {
      ...mode,
      orient: context.orient,
      extentPx: context.extentPx,
      measurer: context.measurer,
      fontSize: context.fontSize,
    };
    next = addMissingEndpoints(next, min, max, makeEndpointTick);
    next = filterEndpointCollisions(next, geometry);
  }
  return markEndpointAnchors(next, min, max, reverse, explicit || includeEndpoints);
}

export function endpointMode(
  domain: Exclude<Domain, { type: "band" }>,
  min: number,
  max: number,
  explicit: boolean,
): EndpointMode {
  const transform = scaleTransform(
    domain.type === "linear" ? (domain.transform ?? "identity") : "identity",
  );
  return {
    min,
    max,
    explicit,
    includeEndpoints: domain.includeEndpoints === true,
    reverse: domain.temporal?.config.reverse === true,
    project: (value) => transform.forward(value),
  };
}

function endpointValues(
  values: readonly number[],
  fmt: (value: number) => string,
  mode: EndpointMode,
  context: DeriveTicksContext,
): NumericTick[] {
  const make = (value: number): NumericTick => ({ value, label: fmt(value), labeled: true });
  return finalizeEndpointTicks(
    values.map((value) => make(value)),
    mode,
    context,
    make,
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
  const ticks = endpointValues(values, fmt, endpointMode(domain, min, max, true), context);
  return { ticks, step, empty: false };
}

function deriveAutomaticTicks(
  domain: Extract<Domain, { type: "linear" }>,
  min: number,
  max: number,
  requestedCount: number,
  format: TickFormatter | undefined,
  context: DeriveTicksContext,
): AxisTicks {
  const mode = endpointMode(domain, min, max, false);
  if (domain.transform === "log10") {
    const values = logTicks(min, max, requestedCount);
    const fmt: (v: number) => string = format ? (v) => format(v, NaN) : defaultLogTickFormat;
    const ticks = endpointValues(values, fmt, mode, context);
    return { ticks, step: NaN, empty: false };
  }
  if (domain.transform === "sqrt") {
    const lo = min < 0 ? 0 : Math.sqrt(min);
    const values = linearTicks(lo, Math.sqrt(max), requestedCount).map((t) => t * t);
    const step = smallestGap(values);
    const fmt: (v: number) => string = format ? (v) => format(v, step) : defaultTickFormat(step);
    const ticks = endpointValues(values, fmt, mode, context);
    return { ticks, step, empty: ticks.length === 0 };
  }
  const values = linearTicks(min, max, requestedCount);
  const step = min === max ? 0 : tickStep(min, max, requestedCount);
  const fmt: (v: number) => string = format ? (v) => format(v, step) : defaultTickFormat(step);
  const ticks = endpointValues(values, fmt, mode, context);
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
  const values = timeTicks(min, max, requestedCount).values;
  const fmt: (v: number) => string = format ? (v) => format(v, NaN) : defaultTimeTickFormat;
  const ticks = endpointValues(values, fmt, endpointMode(domain, min, max, false), context);
  return { ticks, step: NaN, empty: false };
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

  // When the full temporal runtime is present, planAxis owns breaks for time
  // domains (sourceBreaks + measured labels).
  const temporalKind = domain.type === "time" ? domain.temporal?.kind : undefined;
  if (domain.type === "time" && domain.temporal !== undefined && temporalKind !== undefined) {
    const runtime = getTemporalRuntime();
    if (runtime !== null) {
      return requireTemporalSupport().deriveAxisTicks(
        runtime,
        domain,
        { ...domain.temporal, kind: temporalKind },
        format,
        context,
      );
    }
  }

  // Explicit breaks override derivation (out-of-domain breaks are dropped).
  // Without the runtime (lean render entry), honor converted domain.breaks here
  // so they are not silently replaced by automatic timeTicks.
  if (domain.breaks !== undefined) {
    return deriveExplicitTicks(domain.breaks, domain, min, max, format, context);
  }

  if (domain.type === "time") {
    // Lean `@ggts-sh/core/render` still classifies ISO columns as temporal and
    // trains a time scale: use timeTicks + formatTime instead of throwing when
    // planAxis is unavailable.
    return deriveTimeDomainTicks(domain, min, max, requestedCount, format, context);
  }
  return deriveAutomaticTicks(domain, min, max, requestedCount, format, context);
}

function smallestGap(values: readonly number[]): number {
  let gap = 0;
  for (let i = 1; i < values.length; i++) {
    const d = Math.abs(values[i]! - values[i - 1]!);
    if (d > 0 && (gap === 0 || d < gap)) gap = d;
  }
  return gap;
}
