/** Continuous/time layout-domain display context for panel chrome. */
import type { PortableSpec, TemporalScaleKind } from "@ggts-sh/spec";

import type { TemporalLayoutDomainContext } from "../layout/layout.js";
import type { PositionScale } from "../scales/train.js";

export function displayTemporalAxis(
  aesthetic: "x" | "y",
  scale: PositionScale,
  kind: TemporalScaleKind | null,
  config: NonNullable<PortableSpec["scales"]>["x"],
  panelIndex: number,
): TemporalLayoutDomainContext | undefined {
  if (scale.type === "band") return undefined;
  const configuredBreaks = config?.breaks;
  const needsContext =
    config?.includeEndpoints === true || configuredBreaks !== undefined || config?.reverse === true;
  if (scale.type === "time" && kind === null && !needsContext) return undefined;
  if (scale.type === "linear" && !needsContext) return undefined;
  const authoredBreaks = Array.isArray(configuredBreaks) ? configuredBreaks : undefined;
  return {
    aesthetic,
    panelIndex,
    ...(scale.type === "time" && kind !== null && { kind }),
    config: config ?? {},
    ...(scale.type === "time" && authoredBreaks !== undefined && { sourceBreaks: authoredBreaks }),
  };
}
