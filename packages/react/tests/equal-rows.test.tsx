/** A parent render that makes equal rows again does not build or paint the chart. */
import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { GeomPoint, GGPlot } from "../src/index.js";
import type { GGPlotProps } from "../src/index.js";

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
