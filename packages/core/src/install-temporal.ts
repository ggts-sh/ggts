/**
 * Side-effect module: wire full Temporal polyfill parsing + axis planning.
 * Imported by the full `@ggts-sh/core` barrel and `@ggts-sh/core/temporal`.
 */
import {
  canonicalTemporalParserKey,
  ensureTemporalPolyfill,
  inferTemporalColumn,
  parseTemporalColumn,
} from "@ggts-sh/spec/internal";
import { parseTemporal, type TemporalParserSpec } from "@ggts-sh/spec";
import { isoEpochMs, UTC_TIMEZONE_ALIASES } from "@ggts-sh/spec/temporal-core";

import { compileTemporalLabelFormat } from "./layout/format-temporal-labels.js";
import type { TemporalLabelFormatOptions } from "./layout/format-temporal-labels.js";
import { deriveTemporalAxisTicks } from "./layout/temporal-axis-ticks.js";
import { planTemporalAxis } from "./layout/temporal-guide.js";
import {
  reportAnnotationParse,
  reportFieldParseFailures,
} from "./pipeline/temporal-parse-reports.js";
import { getTemporalRuntime, installTemporalRuntime } from "./temporal-runtime.js";
import { installTemporalSupport } from "./temporal-support-registry.js";
import type { CellValue, ParsedColumnOptions } from "./table-types.js";

function toSpecParseOptions(options: Pick<ParsedColumnOptions, "timezone" | "disambiguation">) {
  return {
    ...(options.timezone !== undefined && { timezone: options.timezone }),
    ...(options.disambiguation !== undefined && { disambiguation: options.disambiguation }),
  };
}

/** Install the date parser and the date axis, with the polyfill that time zones need. */
export function installTemporal(): void {
  // Pull `temporal-polyfill` into this full-core graph only (not lean render).
  ensureTemporalPolyfill();
  installTemporalWithoutPolyfill();
}

/**
 * Install the date parser and the date axis only. Dates in UTC need no more. Other time zones
 * need a browser with `Temporal`, or {@link installTemporal}.
 */
export function installTemporalWithoutPolyfill(): void {
  installTemporalSupport({
    deriveAxisTicks: deriveTemporalAxisTicks,
    reportAnnotationParse,
    reportFieldParseFailures,
  });
  if (getTemporalRuntime() !== null) return;
  installTemporalRuntime({
    parseColumn: (raw: readonly CellValue[], parser: TemporalParserSpec | "auto", options) => {
      const parsed = parseTemporalColumn(raw, parser, toSpecParseOptions(options));
      return {
        decision: parsed.decision,
        semantic: parsed.semantic,
        valid: parsed.valid,
        kind: parsed.decision.kind ?? undefined,
        precision: parsed.decision.precision ?? undefined,
      };
    },
    inferColumn: (raw: readonly CellValue[], options) =>
      inferTemporalColumn(raw, toSpecParseOptions(options)),
    parseBound: (value, parser, options) => {
      const specOptions = toSpecParseOptions(options);
      if (parser !== "auto") {
        const result = parseTemporal(value, parser, specOptions);
        return result.ok && Number.isFinite(result.epochMs) ? result.epochMs : null;
      }
      if (
        typeof value === "string" &&
        (specOptions.timezone === undefined || UTC_TIMEZONE_ALIASES.has(specOptions.timezone))
      ) {
        const iso = isoEpochMs(value);
        if (iso !== undefined) return iso;
      }
      const parsed = parseTemporalColumn([value], "auto", specOptions);
      return parsed.valid[0] === 1 && Number.isFinite(parsed.semantic[0])
        ? parsed.semantic[0]!
        : null;
    },
    planAxis: planTemporalAxis,
    parserKey: (parser: TemporalParserSpec) => canonicalTemporalParserKey(parser),
    compileLabelFormat: (pattern, options) =>
      compileTemporalLabelFormat(pattern, options as TemporalLabelFormatOptions),
  });
}
