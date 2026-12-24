/** Temporal parse helpers shared by the color and style value views. */
import { temporalParserConfigurationError, type TemporalParserSpec } from "@ggts-sh/spec";

import { encodeKey } from "../scales/state.js";
import type { CellValue } from "../table.js";
import { cellToNumber } from "../table.js";
import { getTemporalRuntime } from "../temporal-runtime.js";

export function runtimeParseColumn(
  values: readonly CellValue[],
  parser: TemporalParserSpec | "auto",
  options: { timezone?: string; disambiguation?: "compatible" | "earlier" | "later" | "reject" },
) {
  const runtime = getTemporalRuntime();
  if (runtime !== null) return runtime.parseColumn(values, parser, options);
  const semantic = new Float64Array(values.length);
  const valid = new Uint8Array(values.length);
  for (let i = 0; i < values.length; i++) {
    const n = cellToNumber(values[i]!);
    semantic[i] = n;
    if (Number.isFinite(n)) valid[i] = 1;
  }
  return {
    decision: {
      status: "nominal" as const,
      parser: null,
      parserKey: "lite",
      kind: null,
      precision: null,
      evidence: [],
      nonNullCount: 0,
      validatedCount: 0,
      failedCount: 0,
      candidates: [],
    },
    semantic,
    valid,
  };
}

function runtimeParseOne(
  value: CellValue,
  parser: TemporalParserSpec,
  options: { timezone?: string; disambiguation?: "compatible" | "earlier" | "later" | "reject" },
): { ok: true; epochMs: number } | { ok: false } {
  const runtime = getTemporalRuntime();
  if (runtime !== null) {
    const parsed = runtime.parseColumn([value], parser, options);
    if (parsed.valid[0] === 1) return { ok: true, epochMs: parsed.semantic[0]! };
    return { ok: false };
  }
  const n = cellToNumber(value);
  return Number.isFinite(n) ? { ok: true, epochMs: n } : { ok: false };
}

export function temporalParseOptions(
  config:
    | { timezone?: string; disambiguation?: "compatible" | "earlier" | "later" | "reject" }
    | undefined,
) {
  return {
    ...(config?.timezone !== undefined && { timezone: config.timezone }),
    ...(config?.disambiguation !== undefined && { disambiguation: config.disambiguation }),
  };
}

/** Why no value of the column can parse, such as an unknown time zone; null when the config is good. */
export function temporalConfigurationCause(
  config: ({ parse?: TemporalParserSpec } & Parameters<typeof temporalParseOptions>[0]) | undefined,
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
  parser: TemporalParserSpec | null,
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
    if (parser === null) return undefined;
    const result = runtimeParseOne(value as CellValue, parser, options);
    return result.ok ? result.epochMs : undefined;
  };
}
