/** A new title or theme draws the chart again, but keeps its statistics and scales. */
import { act, render } from "@testing-library/react";
import { expect, it } from "vitest";
import type { RenderModel } from "@ggts-sh/core";

import {
  createPlotInteraction,
  GeomPoint,
  GeomSmooth,
  GGPlot,
  GuideLegend,
  Labs,
  Theme,
} from "../src/index.js";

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
  const chart = ({ title, color, theme, base, guideTitle, guidePosition }: Look) => (
    <GGPlot
      data={rows}
      aes={{ x: "x", y: "y", color: "g" }}
      identity="x"
      width={480}
      height={320}
      zoom
      interaction={interaction}
      interactionScope={scope}
      onrender={(next) => {
        model = next;
      }}
    >
      <GeomPoint />
      <GeomSmooth method="lm" />
      <Labs title={title} color={color} />
      <Theme name={theme} titleSize={base} />
      <GuideLegend
        channel="color"
        position={guidePosition}
        {...(guideTitle !== undefined && { title: guideTitle })}
      />
    </GGPlot>
  );
  const view = render(chart(start));
  return {
    model: () => model!,
    /** The drawing without the ids, which are new for each chart. */
    drawing: () => view.container.innerHTML.replaceAll(/_r_\w+_/g, "ID"),
    show: (look: Look) => {
      view.rerender(chart(look));
    },
    zoom: () => {
      act(() => {
        interaction.setZoom({ x: [5, 20] }, { scope });
      });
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

it("draws rows of the `spec` prop that changed in place together with the title", () => {
  let model: RenderModel | undefined;
  const values = [1, 2, 3].map((x) => ({ x, y: x }));
  const data = { values };
  const layers = [{ geom: "point" as const, aes: { x: "x", y: "y" } }];
  const chart = (title: string) => (
    <GGPlot
      spec={{ data, layers, labs: { title } }}
      width={480}
      height={320}
      onrender={(next) => {
        model = next;
      }}
    />
  );
  const view = render(chart("One"));
  values[2].y = 100;
  view.rerender(chart("Two"));
  expect(model!.domains.effective.y[1]).toBeGreaterThan(99);
});
