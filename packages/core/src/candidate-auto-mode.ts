import type { ResolvedCandidateInspectMode } from "./candidate-store-types.js";

/** ResolvedCandidateInspectMode → compact code; shared with pipeline candidate resolvers. */
export const AUTO_MODE_CODE = { exact: 0, x: 1, y: 2, xy: 3 } as const;

export const AUTO_MODES = [
  "exact",
  "x",
  "y",
  "xy",
] as const satisfies readonly ResolvedCandidateInspectMode[];
