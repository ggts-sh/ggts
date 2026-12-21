import type { SceneInteractiveStepsLegendEntry } from "./scene.js";

/** True when a stepped scene entry retains the bounds needed for interaction. */
export function isInteractiveStepsLegendEntry(entry: {
  readonly value?: unknown;
  readonly lower?: unknown;
  readonly upper?: unknown;
  readonly upperInclusive?: unknown;
}): entry is SceneInteractiveStepsLegendEntry {
  return (
    typeof entry.value === "number" &&
    entry.value === entry.lower &&
    typeof entry.upper === "number" &&
    typeof entry.upperInclusive === "boolean"
  );
}
