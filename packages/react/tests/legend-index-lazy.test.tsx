import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RenderModel } from "@ggts-sh/core";
import { buildLegendEntryKeyIndexForPlot } from "@ggts-sh/core/interaction";
import { fireEvent, render } from "@testing-library/react";

import { GGPlot, GeomPoint, Inspect } from "../src/index.js";

vi.mock("@ggts-sh/core/interaction", { spy: true });

const data = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, x: i, y: i, g: `g${i % 3}` }));
const chart = (props: {
  legendFilter?: boolean;
  legendFocus?: boolean;
  oninspect?: () => void;
  onrender?: (model: RenderModel) => void;
}) => (
  <GGPlot
    data={data}
    aes={{ x: "x", y: "y", color: "g" }}
    width={600}
    height={400}
    identity="id"
    {...props}
  >
    <GeomPoint />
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

  it("is not built when the pointer moves over a mark", () => {
    const oninspect = vi.fn<() => void>();
    let model: RenderModel | undefined;
    const onrender = (next: RenderModel) => {
      model = next;
    };
    const view = render(chart({ legendFocus: true, oninspect, onrender }));
    const mark = model!.candidates.candidate(4)!;
    const capture = view.container.querySelector(".gg-capture")!;
    const box = capture.getBoundingClientRect();
    fireEvent.pointerMove(capture, { clientX: box.left + mark.x, clientY: box.top + mark.y });
    expect(oninspect).toHaveBeenCalled();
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
