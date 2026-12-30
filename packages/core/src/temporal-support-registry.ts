/**
 * Pipeline code that runs only with an installed temporal runtime.
 *
 * Every caller checks {@link getTemporalRuntime} first, so builds without
 * `installTemporal()` never reach this code and do not include it. It is not
 * part of the public {@link TemporalRuntime} type.
 */
import type { deriveTemporalAxisTicks } from "./layout/temporal-axis-ticks.js";
import type {
  reportAnnotationParse,
  reportFieldParseFailures,
} from "./pipeline/temporal-parse-reports.js";

export interface TemporalSupport {
  readonly deriveAxisTicks: typeof deriveTemporalAxisTicks;
  readonly reportAnnotationParse: typeof reportAnnotationParse;
  readonly reportFieldParseFailures: typeof reportFieldParseFailures;
}

let support: TemporalSupport | null = null;

export function installTemporalSupport(next: TemporalSupport): void {
  support = next;
}

export function requireTemporalSupport(): TemporalSupport {
  if (support === null) {
    throw new Error("Call installTemporal() from @ggts-sh/core before you use a temporal runtime.");
  }
  return support;
}
