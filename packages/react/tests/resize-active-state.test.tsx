import { act, fireEvent, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { SpecInput } from "@ggts-sh/spec";

import { createPlotInteraction, GGPlot } from "../src/index.js";

const scope = { keys: "rows", x: "x", y: "y" };
const rowsOf = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `row ${i}`,
    x: i,
    y: (i * 7) % count,
    g: `g${i % 3}`,
    p: `p${i % 2}`,
  }));
const x = { field: "x" };
const y = { field: "y" };
const color = { field: "g" };

const charts: Record<string, Omit<SpecInput, "data">> = {
  points: { aes: { x, y, color }, layers: [{ geom: "point" }] },
  facets: { aes: { x, y, color }, facet: { wrap: "p" }, layers: [{ geom: "point" }] },
  lines: { aes: { x, y, color }, layers: [{ geom: "line" }, { geom: "point" }] },
  "polar lines": { aes: { x, y, color }, coord: { type: "radial" }, layers: [{ geom: "line" }] },
  bars: { aes: { x: color, y, fill: color }, layers: [{ geom: "col" }] },
  labels: {
    aes: { x, y, color, label: { field: "id" } },
    layers: [{ geom: "text", params: { checkOverlap: true } }],
  },
  histogram: { aes: { x, fill: color }, layers: [{ geom: "histogram", params: { bins: 5 } }] },
};

function chartOf(spec: SpecInput, width: number, selected: readonly string[]) {
  const interaction = createPlotInteraction();
  interaction.setSelection(selected, { scope });
  interaction.setEmphasis(
    rowsOf(30).flatMap(({ id, g }) => (g === "g1" ? [id] : [])),
    { scope },
  );
  interaction.setInterval(
    {
      panelId: "panel:all",
      preset: "independent",
      domains: { x: { kind: "linear", domain: [5, 9] } },
      keys: ["row 7"],
    },
    { scope },
  );
  return (size = width) => (
    <GGPlot
      spec={spec}
      identity="id"
      width={size}
      height={320}
      inspect
      legendFocus
      interaction={interaction}
      interactionScope={scope}
    />
  );
}
/** The drawing without the ids, which are new for each chart. */
const drawing = (container: HTMLElement) => container.innerHTML.replaceAll(/_r_\w+_/g, "ID");

for (const [name, chart] of Object.entries(charts))
  it(`shows the same state after a new size as a new chart of that size: ${name}`, () => {
    const spec: SpecInput = { ...chart, data: { values: rowsOf(30) } };
    const resized = chartOf(spec, 180, ["row 4", "row 14"]);
    const view = render(resized());
    const narrow = drawing(view.container);
    view.rerender(resized(520));
    const fresh = render(chartOf(spec, 520, ["row 4", "row 14"])());
    expect(drawing(view.container)).toBe(drawing(fresh.container));
    expect(drawing(view.container)).not.toBe(narrow);
    expect(view.container.innerHTML).toMatch(/opacity|gg-selected-ring/);
  });

it("reads the row keys of the marks one time for all sizes", () => {
  const count = 600;
  const spec: SpecInput = {
    data: { values: rowsOf(count) },
    aes: { x, y },
    layers: [{ geom: "point" }],
  };
  const sized = chartOf(spec, 400, ["row 4"]);
  const view = render(sized());
  const get = vi.spyOn(Map.prototype, "get");
  try {
    act(() => {
      view.rerender(sized(500));
    });
    expect(get.mock.calls.length).toBeLessThan(count);
  } finally {
    get.mockRestore();
  }
  // The selected row and the row of the stored interval.
  expect(view.container.querySelectorAll(".gg-selected-ring")).toHaveLength(2);
});

it("keeps a pinned tooltip at its mark for a new size", () => {
  const spec: SpecInput = { ...charts["points"], data: { values: rowsOf(30) } };
  const sized = chartOf(spec, 400, []);
  const view = render(sized());
  const capture = view.container.querySelector<HTMLElement>(".gg-capture")!;
  const mark = view.container.querySelectorAll(".gg-marks circle")[9].getBoundingClientRect();
  const touch = { clientX: mark.x + 2, clientY: mark.y + 2, pointerType: "touch" };
  fireEvent.pointerDown(capture, touch);
  fireEvent.pointerUp(capture, touch);
  const card = () => view.container.querySelector<HTMLElement>(".gg-tooltip-pinned")!;
  const [text, left] = [card().textContent, card().getBoundingClientRect().left];
  view.rerender(sized(700));
  expect(card().textContent).toBe(text);
  expect(card().getBoundingClientRect().left).toBeGreaterThan(left + 50);
});
