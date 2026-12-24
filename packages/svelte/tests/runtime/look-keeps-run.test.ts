/** A new title or theme draws the chart again, but keeps its statistics and scales. */
import { fromAny } from "@total-typescript/shoehorn";
import { flushSync } from "svelte";
import { expect, it } from "vitest";
import type { RenderModel } from "@ggts-sh/core";

import "../setup-register-all.js";
import GGPlot from "../../src/lib/GGPlot.svelte";
import { createPlotInteraction } from "../../src/lib/index.js";
import LookPlot from "../fixtures/LookPlot.svelte";
import { render } from "../helpers/render.js";

const scope = { keys: "rows", x: "x", y: "y" };
const rows = Array.from({ length: 30 }, (_, x) => ({ x, y: (x * 7) % 30, g: `g${x % 3}` }));
const first = { title: "One", color: "Group", theme: "light" as const, base: 12 };
type Look = Omit<typeof first, "theme"> & { theme: "light" | "dark" };

function mount(start: Look) {
  const interaction = createPlotInteraction();
  let model: RenderModel | undefined;
  const view = render(LookPlot, {
    start,
    data: rows,
    aes: { x: "x", y: "y", color: "g" },
    width: 480,
    height: 320,
    zoom: true,
    interaction,
    interactionScope: scope,
    onrender: (next: RenderModel) => {
      model = next;
    },
  });
  flushSync();
  return {
    model: () => model!,
    /** The drawing without the ids, which are new for each chart. */
    drawing: () =>
      view.container.innerHTML
        .replaceAll(/<!--.*?-->/g, "")
        .replaceAll(/gg-[a-z]?\d+[\w-]*|c\d+-\w+|[cs]\d+/g, "ID"),
    show: (look: Look) => {
      fromAny<{ show(next: Look): void }>(view.component).show(look);
      flushSync();
    },
    zoom: () => {
      interaction.setZoom({ x: [5, 20] }, { scope });
      flushSync();
    },
  };
}

it.each([false, true])("keeps the scales for a new title and theme (zoom: %s)", (zoomed) => {
  const view = mount(first);
  if (zoomed) view.zoom();
  const trained = view.model().scales.x;
  for (const change of [{ title: "Two" }, { theme: "dark" as const }, { base: 30 }]) {
    const look: Look = { ...first, ...change };
    const before = view.drawing();
    view.show(look);
    expect(view.model().scales.x).toBe(trained);
    expect(view.drawing()).not.toBe(before);
    const fresh = mount(look);
    if (zoomed) fresh.zoom();
    expect(view.drawing()).toBe(fresh.drawing());
  }
});

it("shows a new legend title", () => {
  const view = mount(first);
  view.show({ ...first, color: "Team" });
  expect(view.drawing()).toBe(mount({ ...first, color: "Team" }).drawing());
  expect(view.drawing()).toContain("Team");
});

it("draws rows of the `spec` prop that changed in place together with the title", async () => {
  let model: RenderModel | undefined;
  const values = [1, 2, 3].map((x) => ({ x, y: x }));
  const plot = (title: string) => ({
    spec: {
      data: { values },
      layers: [{ geom: "point" as const, aes: { x: "x", y: "y" } }],
      labs: { title },
    },
    width: 480,
    height: 320,
    onrender: (next: RenderModel) => {
      model = next;
    },
  });
  const view = render(GGPlot, plot("One"));
  flushSync();
  values[2].y = 100;
  await view.rerender(plot("Two"));
  flushSync();
  expect(model!.domains.effective.y[1]).toBeGreaterThan(99);
});
