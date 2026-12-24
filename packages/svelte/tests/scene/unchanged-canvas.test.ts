import { flushSync } from "svelte";
import { expect, it, vi } from "vitest";

import { createPlotInteraction, GGPlot } from "../../src/lib/index.js";
import { render } from "../helpers/render.js";

const scope = { keys: "plot", x: "x", y: "y" };
const rowsOf = (n: number, prefix: string) =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, x: i, y: (i * 37) % 101 }));

it("paints a canvas again only for another focus, a clear, and a new theme", async () => {
  const interaction = createPlotInteraction();
  render(GGPlot, {
    data: rowsOf(20, "r"),
    aes: { x: "x", y: "y" },
    layers: [
      { geom: "point", render: "canvas" },
      { geom: "line", data: { values: rowsOf(4, "line r") } },
    ],
    width: 640,
    height: 400,
    key: "id",
    interaction,
    interactionScope: scope,
  });
  flushSync();
  const paint = vi.spyOn(CanvasRenderingContext2D.prototype, "clearRect");
  const focus = (keys: string[]) => {
    paint.mockClear();
    interaction.setEmphasis(keys, { scope });
    flushSync();
    return paint.mock.calls.length;
  };
  try {
    expect(focus(["line r0"])).toBe(1);
    expect(focus(["line r1"])).toBe(0);
    paint.mockClear();
    document.documentElement.dataset["theme"] = "other";
    await vi.waitFor(() => {
      expect(paint).toHaveBeenCalledTimes(1);
    });
    expect(focus(["line r2"])).toBe(0);
    document.documentElement.dataset["theme"] = "third";
    expect(focus(["line r3"])).toBe(0);
    await vi.waitFor(() => {
      expect(paint).toHaveBeenCalledTimes(1);
    });
    expect(focus(["line r2", "r5"])).toBe(1);
    expect(focus(["r6"])).toBe(1);
    expect(focus(["line r0"])).toBe(1);
    expect(focus([])).toBe(1);
  } finally {
    delete document.documentElement.dataset["theme"];
    paint.mockRestore();
  }
});
