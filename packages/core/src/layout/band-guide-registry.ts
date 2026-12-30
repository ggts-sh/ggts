/**
 * Band-axis guide registry.
 *
 * Continuous-x/y charts never call the planner. Register it only when a
 * categorical axis needs measured wrap/rotate/thin layout. The planner and the
 * code that turns its result into ticks and a guide plan register together.
 * The text of the band diagnostics stays with the render model, because builds
 * that only render SVG drop it there.
 */
import type { deriveMeasuredBandTicks } from "./band-guide-ticks.js";

/** One band tick after break matching. */
export interface BandTickEntry {
  value: string | number;
  domainIndex: number;
}

export interface BandGuideRuntime {
  readonly deriveTicks: typeof deriveMeasuredBandTicks;
}

let runtime: BandGuideRuntime | undefined;

export function installBandGuideRuntime(next: BandGuideRuntime): void {
  runtime = next;
}

export function getBandGuideRuntime(): BandGuideRuntime | undefined {
  return runtime;
}

export function requireBandGuideRuntime(): BandGuideRuntime {
  if (runtime === undefined) {
    throw new Error(
      `Band axis guide is not registered in this build. Call registerBandGuide() from @ggts-sh/core/headless/register once at startup, or registerBasic() from @ggts-sh/core.`,
    );
  }
  return runtime;
}
