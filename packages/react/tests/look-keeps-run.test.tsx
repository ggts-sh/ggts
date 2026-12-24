/** A new title or theme draws the chart again, but keeps its statistics and scales. */
import { act, render } from "@testing-library/react";
import { expect, it } from "vitest";
import type { RenderModel } from "@ggts-sh/core";

import { createPlotInteraction, GeomPoint, GeomSmooth, GGPlot, Labs, Theme } from "../src/index.js";

const scope = { keys: "rows", x: "x", y: "y" };
const rows = Array.from({ length: 30 }, (_, x) => ({ x, y: (x * 7) % 30, g: `g${x % 3}` }));
const first = { title: "One", color: "Group", theme: "light" as const, base: 12 };
type Look = Omit<typeof first, "theme"> & { theme: "light" | "dark" };

function mount(start: Look) {
  const interaction = createPlotInteraction();
  let model: RenderModel | undefined;
  const chart = ({ title, color, theme, base }: Look) => (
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
