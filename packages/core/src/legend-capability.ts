import {
  INTERACTION_DIAGNOSTIC_CATALOG,
  type InteractionDiagnostic,
} from "./interaction-diagnostics.js";

export type LegendChannelSet = ReadonlySet<string> | "all";

export type LegendTypeRef = {
  readonly type: string;
  readonly scale?: string;
  readonly aesthetics?: readonly string[];
  readonly entries?: readonly {
    readonly value?: unknown;
    readonly lower?: unknown;
    readonly upper?: unknown;
    readonly upperInclusive?: unknown;
  }[];
};

function isInteractiveStepsLegend(legend: LegendTypeRef): boolean {
  if (legend.type !== "steps") return false;
  if (legend.entries === undefined) return true;
  return legend.entries.some(
    (entry) =>
      typeof entry.value === "number" &&
      entry.value === entry.lower &&
      typeof entry.upper === "number" &&
      typeof entry.upperInclusive === "boolean",
  );
}

/**
 * Return the discrete-only advisory when enabled channels have legends but no
 * interactive discrete or stepped guide. Colorbar ramps remain ineligible.
 */
export function legendFocusDiscreteOnlyDiagnostics(
  legendFocusEnabled: boolean,
  legends: readonly LegendTypeRef[],
  channels: LegendChannelSet = "all",
): InteractionDiagnostic[] {
  if (!legendFocusEnabled || legends.length === 0) return [];
  const targeted =
    channels === "all"
      ? legends
      : legends.filter((legend) => {
          const aesthetics = legend.aesthetics ?? [legend.scale];
          return aesthetics.some((aesthetic) => aesthetic !== undefined && channels.has(aesthetic));
        });
  if (targeted.length === 0) return [];
  if (targeted.some((legend) => legend.type === "discrete" || isInteractiveStepsLegend(legend)))
    return [];
  return [
    {
      ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_LEGEND_DISCRETE_ONLY,
      actual: targeted.map((legend) => legend.type),
    },
  ];
}
