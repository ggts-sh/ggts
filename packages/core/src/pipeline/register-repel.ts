/**
 * Granular registration for position="repel" on text and label geoms.
 * Text/label shells self-register; spec-driven apps use this or registerAll().
 *
 * @lifecycle experimental
 */
import { measureRepelRightMargins } from "./position-repel-layout.js";
import { repelGlyphs } from "./position-repel.js";
import { installRepelRuntime } from "./position-repel-registry.js";

let registered = false;

/** Register measured repel layout and geometry. Idempotent. */
export function registerRepel(): void {
  if (registered) return;
  registered = true;
  installRepelRuntime({ measureRepelRightMargins, repelGlyphs });
}
