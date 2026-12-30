import { installBandGuideRuntime } from "./band-guide-registry.js";
import { deriveMeasuredBandTicks } from "./band-guide-ticks.js";

let registered = false;

/** Register the measured categorical axis guide. Idempotent. */
export function registerBandGuide(): void {
  if (registered) return;
  registered = true;
  installBandGuideRuntime({ deriveTicks: deriveMeasuredBandTicks });
}
