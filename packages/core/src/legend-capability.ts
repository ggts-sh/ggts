import {
  INTERACTION_DIAGNOSTIC_CATALOG,
  type InteractionDiagnostic,
} from "./interaction-diagnostics.js";
import { isInteractiveStepsLegendEntry } from "./scene-legend-steps.js";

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

function isEligibleLegend(legend: LegendTypeRef): boolean {
  if (legend.type === "discrete") return true;
  if (legend.type !== "steps") return false;
  if (legend.entries === undefined) return true;
  return legend.entries.some(isInteractiveStepsLegendEntry);
}

function diagnosticForTargets(targeted: readonly LegendTypeRef[]): InteractionDiagnostic | null {
  if (targeted.length === 0) return null;
  if (targeted.some((legend) => isEligibleLegend(legend))) return null;
  return {
    ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_LEGEND_DISCRETE_ONLY,
    actual: targeted.map((legend) => legend.type),
  };
}

/**
 * Return discrete-only advisories when enabled channels have legends with no
 * interactive discrete or stepped guide. Colorbar ramps remain ineligible.
 *
 * Evaluates each channel independently (including when `channels === "all"`)
 * so enabling a discrete channel never suppresses an advisory on a continuous
 * channel.
 */
export function legendFocusDiscreteOnlyDiagnostics(
  legendFocusEnabled: boolean,
  legends: readonly LegendTypeRef[],
  channels: LegendChannelSet = "all",
): InteractionDiagnostic[] {
  if (!legendFocusEnabled || legends.length === 0) return [];
  const channelGroups = new Map<string, LegendTypeRef[]>();
  const unkeyed: LegendTypeRef[] = [];
  for (const legend of legends) {
    const aesthetics = legend.aesthetics ?? (legend.scale === undefined ? [] : [legend.scale]);
    if (aesthetics.length === 0) {
      if (channels === "all") unkeyed.push(legend);
      continue;
    }
    for (const aesthetic of aesthetics) {
      if (channels !== "all" && !channels.has(aesthetic)) continue;
      let group = channelGroups.get(aesthetic);
      if (group === undefined) channelGroups.set(aesthetic, (group = []));
      group.push(legend);
    }
  }
  const groups =
    unkeyed.length > 0 ? [...channelGroups.values(), unkeyed] : [...channelGroups.values()];
  const seen = new Set<string>();
  const diagnostics: InteractionDiagnostic[] = [];
  for (const targeted of groups) {
    const diagnostic = diagnosticForTargets(targeted);
    if (diagnostic === null) continue;
    const key = `${diagnostic.code}:${JSON.stringify(diagnostic.actual)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    diagnostics.push(diagnostic);
  }
  return diagnostics;
}
