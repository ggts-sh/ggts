import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RenderModel } from "@ggts-sh/core";
import { buildLegendEntryKeyIndexForPlot } from "@ggts-sh/core/interaction";
import { fireEvent, render } from "@testing-library/react";

import { GGPlot, GeomPoint, GuideColorsteps, Inspect, ScaleColorBinned } from "../src/index.js";

vi.mock("@ggts-sh/core/interaction", { spy: true });

const data = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, x: i, y: i, g: `g${i % 3}` }));
const chart = (props: {
  legendFilter?: boolean;
  legendFocus?: boolean;
  steps?: boolean;
  oninspect?: () => void;
  onrender?: (model: RenderModel) => void;
}) => (
  <GGPlot
    data={data}
    aes={{ x: "x", y: "y", color: props.steps === true ? "x" : "g" }}
    width={600}
    height={400}
    identity="id"
    {...props}
  >
    <GeomPoint />
    {props.steps === true && <ScaleColorBinned breaks={[0, 6, 12]} range={["#111", "#eee"]} />}
    {props.steps === true && <GuideColorsteps channel="color" focus />}
    <Inspect mode="xy" />
  </GGPlot>
);
const builds = () => vi.mocked(buildLegendEntryKeyIndexForPlot).mock.calls.length;

describe("legend key index", () => {
  beforeEach(() => {
    vi.mocked(buildLegendEntryKeyIndexForPlot).mockClear();
  });

  it("is never built for a chart that only filters", () => {
    const view = render(chart({ legendFilter: true }));
    fireEvent.click(view.container.querySelector("input[type=checkbox]")!);
    const capture = view.container.querySelector(".gg-capture")!;
    const box = capture.getBoundingClientRect();
    fireEvent.pointerMove(capture, { clientX: box.left + 200, clientY: box.top + 200 });
    expect(builds()).toBe(0);
  });

  it.each([false, true])("is not built for a hovered mark, stepped legend: %s", (steps) => {
    const oninspect = vi.fn<() => void>();
    let model: RenderModel | undefined;
    const onrender = (next: RenderModel) => {
      model = next;
    };
    const view = render(chart({ legendFocus: true, oninspect, onrender, steps }));
    const mark = model!.candidates.candidate(4)!;
    const capture = view.container.querySelector(".gg-capture")!;
    const box = capture.getBoundingClientRect();
    fireEvent.pointerMove(capture, { clientX: box.left + mark.x, clientY: box.top + mark.y });
    expect(oninspect).toHaveBeenCalled();
    expect(view.container.querySelectorAll(".gg-legend-target-active")).toHaveLength(steps ? 1 : 0);
    expect(builds()).toBe(0);
  });

  it("is built one time, when the reader first uses a legend entry", () => {
    const view = render(chart({ legendFocus: true }));
    expect(builds()).toBe(0);
    const button = () => view.getByRole("button", { name: /g1 \(.*legend\)/ });
    fireEvent.click(button());
    expect(button().getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button());
    expect(button().getAttribute("aria-pressed")).toBe("false");
    expect(builds()).toBe(1);
  });
});
