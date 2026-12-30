import type { PortableSpec, StyleAesthetic } from "@ggts-sh/spec";

import type { GuidePlan } from "../layout/temporal-guide.js";
import type { LegendInput } from "../legend.js";
import type { ResolvedStyleScale } from "../scales/style.js";
import type { ScaleState } from "../scales/state.js";

import type { IdentityLegend } from "./identity-guide.js";

export type NumericStyleAesthetic = Extract<StyleAesthetic, "size" | "linewidth" | "alpha">;
export type FiniteStyleAesthetic = Extract<StyleAesthetic, "shape" | "linetype">;
export type FiniteStyleConfig = NonNullable<PortableSpec["scales"]>[FiniteStyleAesthetic];

export interface StyleResolution {
  aesthetic: StyleAesthetic;
  resolved: ResolvedStyleScale | null;
  legendInput: LegendInput | null;
  guidePlan: Exclude<GuidePlan, { type: "axis" | "colorbar" | "colorsteps" }> | null;
  state: ScaleState | null;
  hasLatchedWarning?: boolean;
  /** Set by the identity resolvers, which alone need the forced-legend code. */
  identityLegend?: IdentityLegend;
}
