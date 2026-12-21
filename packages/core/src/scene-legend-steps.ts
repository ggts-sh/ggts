import type { SceneLegendEntry } from "./scene.js";

export interface SceneStepsLegendEntry {
  /** Bin lower bound, also used as the public focus-event value. */
  value?: number;
  lower?: number;
  upper?: number;
  upperInclusive?: boolean;
  label: string;
  fullLabel?: string;
  color: string;
  x?: number;
  y: number;
}

export interface SceneInteractiveStepsLegendEntry extends SceneLegendEntry {
  value: number;
  lower: number;
  upper: number;
  upperInclusive: boolean;
}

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
