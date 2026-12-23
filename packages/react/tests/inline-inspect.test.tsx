/** A parent render with an inline tooltip or identity function does not draw the chart again. */
import { act } from "react";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createPlotInteraction, GGPlot, GeomPoint, Inspect } from "../src/index.js";
import type { GGPlotProps, InspectOptions } from "../src/index.js";

type Rows = { id: string; x: number; y: number; g: string }[];
const rowsOf = (n: number, groups = ["a", "b", "c"]): Rows =>
  Array.from({ length: n }, (_, i) => ({
    id: `r${i}`,
    x: i,
    y: (i * 37) % 101,
    g: groups[i % groups.length],
  }));
const data = rowsOf(60);
const aes = { x: "x", y: "y", color: "g" };

function mount(first: Partial<GGPlotProps>, inspect?: InspectOptions) {
  const onrender = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
  const plot = (props: Partial<GGPlotProps>, options?: InspectOptions) => (
    <GGPlot data={data} aes={aes} width={480} height={320} onrender={onrender} {...props}>
      <GeomPoint render="canvas" />
      {options !== undefined && <Inspect {...options} />}
    </GGPlot>
  );
  const { container, rerender } = render(plot(first, inspect));
  const clears = vi.spyOn(CanvasRenderingContext2D.prototype, "clearRect");
  return {
    container,
    onrender,
    show: (props: Partial<GGPlotProps>, options?: InspectOptions) => {
      rerender(plot(props, options));
    },
    /** Paints of the canvas since the last call. */
    paints: () => {
      const count = clears.mock.calls.length;
      clears.mockClear();
      return count;
    },
    hover: () => {
      const capture = container.querySelector(".gg-capture")!;
      const box = capture.getBoundingClientRect();
      act(() => {
        fireEvent.pointerMove(capture, {
          clientX: box.left + box.width / 2,
          clientY: box.top + box.height / 2,
          pointerType: "mouse",
          isPrimary: true,
        });
      });
      return container.querySelector(".gg-tooltip")?.textContent ?? "";
    },
  };
}
const nearest = { mode: "xy", maxDistance: 999 } as const;

describe("a parent render with inline functions", () => {
  it("shows the newest tooltip content without a new model or paint", () => {
    const view = mount({}, { ...nearest, content: () => "first" });
    expect(view.hover()).toContain("first");
    view.paints();
    view.show({}, { ...nearest, content: () => "second" });
    expect(view.paints()).toBe(0);
    expect(view.onrender).toHaveBeenCalledOnce();
    expect(view.hover()).toContain("second");
  });

  it("keeps the colors of the groups when the data changes in the same render", () => {
    const view = mount({}, { ...nearest, content: () => "first" });
    const colors = () => {
      const legend = view.onrender.mock.calls.at(-1)![0].scene.legends[0];
      if (legend.type !== "discrete") throw new Error("missing legend");
      return new Map(legend.entries.map((entry) => [entry.label, entry.color]));
    };
    view.show({ data: rowsOf(40, ["d", "e"]) }, { ...nearest, content: () => "second" });
    const before = colors().get("e");
    view.show({ data: rowsOf(40, ["e", "f"]) }, { ...nearest, content: () => "third" });
    expect(before).toBeDefined();
    expect(colors().get("e")).toBe(before);
  });

  it("draws nothing again when an inline identity gives the same keys", () => {
    const interaction = createPlotInteraction();
    const scope = { keys: "rows", x: "x", y: "y" };
    const props = (suffix = "") => ({
      interaction,
      interactionScope: scope,
      // NaN is a valid key too.
      identity: (row: Record<string, unknown>) =>
        row["id"] === "r0" ? Number.NaN : `${String(row["id"])}${suffix}`,
    });
    const view = mount(props(), nearest);
    act(() => {
      interaction.setSelection(["r1", "r2"], { scope });
    });
    expect(view.paints()).toBeGreaterThan(0);
    view.show(props(), nearest);
    expect(view.paints()).toBe(0);
    // Other keys no longer match the selection, so the marks change.
    view.show(props("!"), nearest);
    expect(view.paints()).toBeGreaterThan(0);
  });
});
