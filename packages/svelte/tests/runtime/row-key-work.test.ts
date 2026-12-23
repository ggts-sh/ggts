import { expect, it, vi } from "vitest";
import { flushSync } from "svelte";
import type { RenderModel } from "@ggts-sh/core";

import { createPlotInteraction } from "../../src/lib/index.js";
import GGPlot from "../../src/lib/GGPlot.svelte";
import "../../src/lib/host-init.js";
import { render } from "../helpers/render.js";

const N = 30;
const rows = Array.from({ length: N }, (_, i) => ({ id: `row ${i}`, x: i, y: (i * 7) % N }));
const plot = {
  data: rows,
  aes: { x: "x", y: "y" },
  layers: [{ geom: "point" as const }],
  width: 480,
  height: 320,
};
const identityOf = () => vi.fn((row: Record<string, unknown>) => String(row["id"]));

it("reads no row key for a chart without an interaction", () => {
  const key = identityOf();
  render(GGPlot, { ...plot, key });
  flushSync();
  expect(key).not.toHaveBeenCalled();
});

it("keeps the row keys for a new size and reads the keys of new rows at the first use", async () => {
  let suffix = "";
  const identity = vi.fn((row: Record<string, unknown>) => String(row["id"]) + suffix);
  const oninspect = vi.fn();
  const ondiagnostic = vi.fn();
  let model: RenderModel | undefined;
  // Overlapping labels are not drawn: the narrow chart shows 17 rows and the wide chart all 30.
  const view = render(GGPlot, {
    ...plot,
    layers: [{ geom: "text" as const, aes: { label: "id" }, params: { checkOverlap: true } }],
    width: 120,
    inspect: { mode: "xy" as const, identity },
    oninspect,
    ondiagnostic,
    onrender: (next: RenderModel) => {
      model = next;
    },
  });
  flushSync();
  const shown = new Set(identity.mock.calls.map(([row]) => row["id"]));
  expect(shown.size).toBe(17);
  expect(identity).toHaveBeenCalledTimes(17);

  identity.mockClear();
  suffix = " changed";
  await view.rerender({ width: 300 });
  expect(model!.candidates.size).toBe(N);
  expect(identity).not.toHaveBeenCalled();

  const target = model!.candidates.candidate(4)!;
  const capture = view.container.querySelector(".gg-capture")!;
  const box = capture.getBoundingClientRect();
  capture.dispatchEvent(
    new PointerEvent("pointermove", {
      clientX: box.left + target.x,
      clientY: box.top + target.y,
      bubbles: true,
    }),
  );
  await expect.poll(() => oninspect.mock.calls.length).toBeGreaterThan(0);
  expect(oninspect.mock.calls.at(-1)?.[0]).toMatchObject({ focus: { key: "row 4" } });
  expect(identity.mock.calls.map(([row]) => row["id"])).toEqual(
    rows.map((row) => row.id).filter((id) => !shown.has(id)),
  );
  expect(ondiagnostic).not.toHaveBeenCalled();
});

it("keeps the selected marks in focus for a new size", async () => {
  const scope = { keys: "rows" };
  const interaction = createPlotInteraction();
  interaction.setEmphasis(["row 3"], { scope });
  const view = render(GGPlot, { ...plot, key: "id", interaction, interactionScope: scope });
  flushSync();
  const focused = () =>
    [...view.container.querySelectorAll<SVGElement>(".gg-points circle")].flatMap((mark, at) =>
      mark.dataset["ggFocused"] === "true" ? [at] : [],
    );
  await expect.poll(focused).toHaveLength(1);
  const before = focused();
  const at480 = view.container.querySelector(".gg-points circle")!.getAttribute("cx");
  await view.rerender({ width: 300 });
  expect(view.container.querySelector(".gg-points circle")!.getAttribute("cx")).not.toBe(at480);
  await expect.poll(focused).toEqual(before);
});

it("reports equal keys one time for all sizes and again for new data", async () => {
  const ondiagnostic = vi.fn();
  const equal = [0, 1].map((x) => ({ id: "same", x, y: x }));
  const reports = () =>
    ondiagnostic.mock.calls.filter(([{ code }]) => code === "INTERACTION_DUPLICATE_KEY").length;
  const view = render(GGPlot, { ...plot, data: equal, key: "id", inspect: true, ondiagnostic });
  flushSync();
  expect(reports()).toBe(1);
  await view.rerender({ width: 300 });
  expect(reports()).toBe(1);
  await view.rerender({ data: [...equal, { id: "other", x: 3, y: 3 }] });
  expect(reports()).toBe(2);
});
