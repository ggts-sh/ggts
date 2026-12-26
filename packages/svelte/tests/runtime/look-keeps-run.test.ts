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
const work = { reads: 0 };
const rows = Array.from({ length: 30 }, (_, x) => ({
  x,
  get y() {
    work.reads++;
    return (x * 7) % 30;
  },
  g: `g${x % 3}`,
}));
const first: Look = {
  title: "One",
  color: "Group",
  theme: "light",
  base: 12,
  guidePosition: "right",
};
type Look = {
  title: string;
  color: string;
  theme: "light" | "dark";
  base: number;
  guideTitle?: string | undefined;
  guidePosition: "right" | "bottom";
};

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

it.each([false, true])(
  "keeps the scales without retraining for a new title, legend title, theme, or guide (zoom: %s)",
  (zoomed) => {
    const view = mount(first);
    if (zoomed) view.zoom();
    const trainedX = view.model().scales.x;
    const trainedColor = view.model().scales.color;
    for (const change of [
      { title: "Two" },
      { color: "Team" },
      { theme: "dark" as const },
      { base: 30 },
      { guidePosition: "bottom" as const },
      { guideTitle: "Cohort", guidePosition: "bottom" as const },
    ]) {
      const look: Look = { ...first, ...change };
      const before = view.drawing();
      // `assemblePortableSpec` reads each row once to detect in-place mutations
      // on `data`; the pipeline itself performs zero row reads.
      work.reads = 0;
      view.show(look);
      expect(view.model().scales.x).toBe(trainedX);
      expect(view.model().scales.color).toBe(trainedColor);
      expect(work.reads, JSON.stringify(change)).toBe(rows.length);
      expect(view.drawing()).not.toBe(before);
      const expectedTitle = look.guideTitle ?? look.color;
      expect(view.model().guidePlans.find((plan) => plan.aesthetic === "color")?.title).toBe(
        expectedTitle,
      );
      expect(view.model().scene.legends.find((legend) => legend.scale === "color")?.title).toBe(
        expectedTitle,
      );
      const fresh = mount(look);
      if (zoomed) fresh.zoom();
      expect(view.drawing()).toBe(fresh.drawing());
    }
  },
);

it("shows a new legend title", () => {
  const view = mount(first);
  work.reads = 0;
  view.show({ ...first, color: "Team" });
  expect(work.reads).toBe(rows.length);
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
