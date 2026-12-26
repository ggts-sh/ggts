/**
 * Side-effect module: wire full Temporal polyfill parsing + axis planning.
 * Imported by the full `@ggts-sh/core` barrel and `@ggts-sh/core/temporal`.
 */
import {
  canonicalTemporalParserKey,
  ensureTemporalPolyfill,
  inferTemporalColumn,
  parseTemporalColumn,
  type TemporalParserSpec,
} from "@ggts-sh/spec";

import { compileTemporalLabelFormat } from "./layout/format-temporal-labels.js";
import type { TemporalLabelFormatOptions } from "./layout/format-temporal-labels.js";
import { planTemporalAxis } from "./layout/temporal-guide.js";
import { getTemporalRuntime, installTemporalRuntime } from "./temporal-runtime.js";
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
    planAxis: planTemporalAxis,
    parserKey: (parser: TemporalParserSpec) => canonicalTemporalParserKey(parser),
    compileLabelFormat: (pattern, options) =>
      compileTemporalLabelFormat(pattern, options as TemporalLabelFormatOptions),
  });
}
