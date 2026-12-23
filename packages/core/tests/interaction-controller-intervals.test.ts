import { expect, it } from "bun:test";

import { createPlotInteraction } from "../src/interaction-entry.js";

const scope = { keys: "rows", x: "x", y: "y" };
const interval = (panelId: string, keys: string[]) => ({
  panelId,
  preset: "independent" as const,
  domains: { x: { kind: "linear" as const, domain: [1, 2] as [number, number] } },
  keys,
});

it("returns the same list of intervals until an interval changes", () => {
  const interaction = createPlotInteraction<string>();
  interaction.setInterval(interval("a", ["r1", "r2"]), { scope });
  const first = interaction.intervals(scope);
  interaction.setSelection(["r1"], { scope });
  interaction.setEmphasis(["r2"], { scope });
  interaction.setZoom({ x: [0, 5] }, { scope });
  interaction.setInterval(interval("a", ["other"]), { scope: { ...scope, keys: "other rows" } });
  expect(interaction.intervals(scope)).toBe(first);

  interaction.setInterval(interval("b", ["r3"]), { scope });
  expect(interaction.intervals(scope).map(({ panelId }) => panelId)).toEqual(["a", "b"]);
  interaction.reconcileKeys(["r2", "r3"], { scope });
  expect(interaction.intervals(scope).map(({ keys }) => keys)).toEqual([["r2"], ["r3"]]);
  interaction.clearInterval("a", { scope });
  expect(interaction.intervals(scope).map(({ panelId }) => panelId)).toEqual(["b"]);
  interaction.clearIntervals({ scope });
  expect(interaction.intervals(scope)).toEqual([]);
  expect(first).toHaveLength(1);
});
