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

it("reads the row keys of a new size at the first use", async () => {
  const key = identityOf();
  const oninspect = vi.fn();
  let model: RenderModel | undefined;
  const view = render(GGPlot, {
    ...plot,
    key,
    inspect: { mode: "exact" as const },
    oninspect,
    onrender: (next: RenderModel) => {
      model = next;
    },
  });
  flushSync();
  // The first size reads all keys, because it reports missing and equal keys.
  expect(key).toHaveBeenCalledTimes(N);

  key.mockClear();
  await view.rerender({ width: 300 });
  await view.rerender({ width: 400 });
  expect(model!.scene.width).toBe(400);
  expect(key).not.toHaveBeenCalled();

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
  expect(key).toHaveBeenCalledTimes(N);
  expect(oninspect.mock.calls.at(-1)?.[0]).toMatchObject({
    focus: { key: rows[target.rowIndex!].id },
  });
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
