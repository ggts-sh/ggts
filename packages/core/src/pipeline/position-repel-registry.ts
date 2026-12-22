/** Optional repel runtime, installed by registerRepel/registerAll or text shells. */
import type { measureRepelRightMargins } from "./position-repel-layout.js";
import type { repelGlyphs } from "./position-repel.js";

export interface RepelRuntime {
  measureRepelRightMargins: typeof measureRepelRightMargins;
  repelGlyphs: typeof repelGlyphs;
}

let runtime: RepelRuntime | null = null;

export function installRepelRuntime(next: RepelRuntime): void {
  runtime = next;
}

export function getRepelRuntime(): RepelRuntime | null {
  return runtime;
}
