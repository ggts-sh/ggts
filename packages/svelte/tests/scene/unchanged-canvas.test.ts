import { flushSync } from "svelte";
import { expect, it, vi } from "vitest";

import { createPlotInteraction, GGPlot } from "../../src/lib/index.js";
import { render } from "../helpers/render.js";

const scope = { keys: "plot", x: "x", y: "y" };
const rowsOf = (n: number, prefix: string) =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, x: i, y: (i * 37) % 101 }));

it("paints a canvas again only for another focus, a clear, and a new theme", async () => {
  const interaction = createPlotInteraction();
  const { container } = render(GGPlot, {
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
  await vi.waitFor(() => {
    expect(container.querySelector<HTMLElement>(".gg-plot-root")?.dataset["ggReady"]).toBe("true");
  });
  const paint = vi.spyOn(CanvasRenderingContext2D.prototype, "clearRect");
  const focus = (keys: string[]) => {
    paint.mockClear();
    interaction.setEmphasis(keys, { scope });
    flushSync();
    return paint.mock.calls.length > 0;
  };
  try {
    expect(focus(["line r0"])).toBe(true);
    expect(focus(["line r1"])).toBe(false);
    paint.mockClear();
    document.documentElement.dataset["theme"] = "other";
    await vi.waitFor(() => {
      expect(paint).toHaveBeenCalledTimes(1);
    });
    expect(focus(["line r2"])).toBe(false);
    document.documentElement.dataset["theme"] = "third";
    expect(focus(["line r3"])).toBe(false);
    await vi.waitFor(() => {
      expect(paint).toHaveBeenCalledTimes(1);
    });
    expect(focus(["line r2", "r5"])).toBe(true);
    const copy = vi.spyOn(CanvasRenderingContext2D.prototype, "drawImage");
    expect(focus(["r6"])).toBe(true);
    // Only the region around r5 and r6.
    expect(copy).toHaveBeenCalledTimes(1);
    expect(focus(["line r0"])).toBe(true);
    expect(focus([])).toBe(true);
  } finally {
    delete document.documentElement.dataset["theme"];
    paint.mockRestore();
  }
});
