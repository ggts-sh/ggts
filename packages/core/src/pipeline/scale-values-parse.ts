/** Temporal parse helpers shared by the color and style value views. */
import type { TemporalParserSpec } from "@ggts-sh/spec";
import {
  canonicalTemporalParserKey,
  parseLeanTemporalColumn,
  temporalParserConfigurationError,
} from "@ggts-sh/spec/temporal-core";

import { encodeKey } from "../scales/state.js";
import type { CellValue, ParsedColumnOptions } from "../table-types.js";
import { isLeanUnsupportedTimezone, nominalLiteDecision } from "../table-parse-lite.js";
import { getTemporalRuntime } from "../temporal-runtime.js";

type ScaleTemporalOptions = Pick<ParsedColumnOptions, "timezone" | "disambiguation">;

function failedLeanColumn(values: readonly CellValue[], parserKey: string) {
  let nonNullCount = 0;
  for (const value of values) {
    if (value !== null && value !== undefined) nonNullCount++;
  }
  const semantic = new Float64Array(values.length);
  semantic.fill(Number.NaN);
  return {
    decision: nominalLiteDecision(parserKey, nonNullCount, nonNullCount),
    semantic,
    valid: new Uint8Array(values.length),
  };
}

function leanUnsupportedOptions(options: ScaleTemporalOptions): boolean {
  return (
    isLeanUnsupportedTimezone(options) || temporalParserConfigurationError("auto", options) !== null
  );
}

export function runtimeParseColumn(
  values: readonly CellValue[],
  parser: TemporalParserSpec | "auto",
  options: ScaleTemporalOptions,
) {
  const runtime = getTemporalRuntime();
  if (runtime !== null) return runtime.parseColumn(values, parser, options);
  if (parser !== "auto") return failedLeanColumn(values, canonicalTemporalParserKey(parser));
  if (leanUnsupportedOptions(options)) return failedLeanColumn(values, "lite:auto");
  const parsed = parseLeanTemporalColumn(values);
  // Match full parseTemporalColumn: non-temporal columns do not expose numeric
  // or partial-ISO values to censored temporal color/style scales.
  if (parsed.decision.status !== "temporal") {
    parsed.semantic.fill(Number.NaN);
    parsed.valid.fill(0);
  }
  return parsed;
}

function runtimeParseOne(
  value: CellValue,
  lookup: { parser: TemporalParserSpec; explicit: boolean },
  options: ScaleTemporalOptions,
): { ok: true; epochMs: number } | { ok: false } {
  const runtime = getTemporalRuntime();
  if (runtime !== null) {
    const parsed = runtime.parseColumn([value], lookup.parser, options);
    if (parsed.valid[0] === 1) return { ok: true, epochMs: parsed.semantic[0]! };
    return { ok: false };
  }
  if (lookup.explicit || leanUnsupportedOptions(options)) return { ok: false };
  if ((lookup.parser as string) === "native-date") {
    return value instanceof Date && Number.isFinite(value.getTime())
      ? { ok: true, epochMs: value.getTime() }
      : { ok: false };
  }
  if (lookup.parser !== "iso") return { ok: false };
  const parsed = parseLeanTemporalColumn([value]);
  return parsed.decision.status === "temporal" && parsed.valid[0] === 1
    ? { ok: true, epochMs: parsed.semantic[0]! }
    : { ok: false };
}

export function temporalParseOptions(config: ScaleTemporalOptions | undefined) {
  return {
    ...(config?.timezone !== undefined && { timezone: config.timezone }),
    ...(config?.disambiguation !== undefined && { disambiguation: config.disambiguation }),
  };
}

/** Why no value of the column can parse, such as an unknown time zone; null when the config is good. */
export function temporalConfigurationCause(
  config: ({ parse?: TemporalParserSpec } & ScaleTemporalOptions) | undefined,
): string | null {
  const error = temporalParserConfigurationError(
    config?.parse ?? "auto",
    temporalParseOptions(config),
  );
  return error === null ? null : `The ${error}.`;
}

/**
 * Source value → time. Marks ask in the order of `values`, so a walk forward
 * answers them; the text map is built only when a value is not ahead.
 */
export function temporalLookup(
  values: readonly CellValue[],
  parsed: { readonly semantic: Float64Array; readonly valid: Uint8Array },
  target: { readonly parser: TemporalParserSpec | null; readonly explicit: boolean },
  options: ReturnType<typeof temporalParseOptions>,
): (value: unknown) => number | undefined {
  let next = 0;
  let byKey: Map<string, number> | null = null;
  return (value): number | undefined => {
    if (value === null || value === undefined) return undefined;
    if (byKey === null) {
      while (next < values.length) {
        const at = next++;
        if (values[at] === value && parsed.valid[at] === 1) return parsed.semantic[at];
      }
      byKey = new Map();
      for (let index = 0; index < values.length; index++) {
        if (parsed.valid[index] === 1) byKey.set(encodeKey(values[index]), parsed.semantic[index]!);
      }
    }
    try {
      const cached = byKey.get(encodeKey(value));
      if (cached !== undefined) return cached;
    } catch {
      return undefined;
    }
    if (target.parser === null) return undefined;
    const result = runtimeParseOne(
      value as CellValue,
      { parser: target.parser, explicit: target.explicit },
      options,
    );
    return result.ok ? result.epochMs : undefined;
  };
}
