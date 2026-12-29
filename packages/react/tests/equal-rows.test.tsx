/** A parent render that makes equal rows again does not build or paint the chart. */
import { act, fireEvent, render } from "@testing-library/react";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { registerCanvasPainter } from "@ggts-sh/core/dom";
import { GeomPoint, GGPlot, registerCanvas } from "../src/index.js";
import type { GGPlotProps } from "../src/index.js";

beforeAll(() => {
  registerCanvas();
});

afterAll(() => {
  registerCanvasPainter(null);
});

const rows = () => Array.from({ length: 50 }, (_, i) => ({ id: i, x: i, y: (i * 37) % 101 }));
const aes = { x: "x", y: "y" };

function mount(data: GGPlotProps["data"], pointData?: GGPlotProps["data"]) {
  const onrender = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
  const plot = (next: GGPlotProps["data"], nextPoint?: GGPlotProps["data"]) => (
    <GGPlot data={next} aes={aes} width={480} height={320} inspect onrender={onrender}>
      <GeomPoint render="canvas" {...(nextPoint !== undefined && { data: nextPoint })} />
    </GGPlot>
  );
  const { rerender } = render(plot(data, pointData));
  const clears = vi.spyOn(CanvasRenderingContext2D.prototype, "clearRect");
  return {
    onrender,
    clears,
    show: (next: GGPlotProps["data"], nextPoint?: GGPlotProps["data"]) => {
      rerender(plot(next, nextPoint));
    },
  };
}

it("keeps the chart when a parent render makes equal rows again", () => {
  const view = mount(rows().filter((row) => row.x > 9));
  for (let i = 0; i < 3; i++) view.show(rows().filter((row) => row.x > 9));
  expect(view.onrender).toHaveBeenCalledOnce();
  expect(view.clears).not.toHaveBeenCalled();
});

it("keeps the chart when a layer gets equal rows again", () => {
  const data = rows();
  const view = mount(data, rows().slice(5));
  view.show(data, rows().slice(5));
  expect(view.onrender).toHaveBeenCalledOnce();
  view.show(data, rows().slice(6));
  expect(view.onrender).toHaveBeenCalledTimes(2);
});

it("draws each new array with other rows, also when the parent changed a row in place", () => {
  const data = rows();
  const view = mount(data);
  data[49].y = 500;
  view.show([...data]);
  expect(view.onrender).toHaveBeenCalledTimes(2);
  view.show(data.slice(0, -1));
  expect(view.onrender).toHaveBeenCalledTimes(3);
});

it("compares map rows for a parent render, not for a pointer move", () => {
  let reads = 0;
  const corners = [
    [0, 0],
    [4, 0],
    [4, 4],
    [0, 4],
  ].map(([long, lat]) => ({
    id: "a",
    lat,
    get long() {
      reads++;
      return long;
    },
  }));
  const layers = [
    { geom: "map", params: { map: { values: corners } }, aes: { map_id: { field: "id" } } },
  ] as unknown as GGPlotProps["layers"];
  const onrender = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
  const oninspect = vi.fn<NonNullable<GGPlotProps["oninspect"]>>();
  const data = [{ id: "a", v: 1 }];
  const plot = () => (
    <GGPlot {...{ data, layers, onrender, oninspect }} width={480} height={320} inspect />
  );
  const { container, rerender } = render(plot());
  const capture = container.querySelector(".gg-capture")!;
  const box = capture.getBoundingClientRect();
  const move = (x: number) => {
    act(() => {
      const at = { clientX: box.left + x, clientY: box.top + 150, pointerType: "mouse" };
      fireEvent.pointerMove(capture, at);
    });
  };
  reads = 0;
  for (const x of [200, 1, 220, 1, 240]) move(x);
  expect(oninspect.mock.calls.length).toBeGreaterThan(2);
  expect(reads).toBe(0);

  corners[2].lat = 9;
  rerender(plot());
  expect(reads).toBeGreaterThan(0);
  expect(onrender).toHaveBeenCalledTimes(2);
});
