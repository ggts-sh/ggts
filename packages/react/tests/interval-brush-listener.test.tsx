/** A brush without a listener shows its rectangle, and does not collect the selected rows. */
import { act } from "react";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { GGPlot, GeomPoint } from "../src/index.js";
import type { GGPlotProps } from "../src/index.js";

const ROWS = 400;
const data = Array.from({ length: ROWS }, (_, i) => ({ id: `r${i}`, x: i, y: (i * 37) % 101 }));

function brush(listeners: Pick<GGPlotProps, "onselect" | "oninteraction">) {
  const { container } = render(
    <GGPlot
      data={data}
      aes={{ x: "x", y: "y" }}
      width={800}
      height={500}
      identity="id"
      select="interval"
      {...listeners}
    >
      <GeomPoint />
    </GGPlot>,
  );
  const capture = container.querySelector(".gg-capture")!;
  const box = capture.getBoundingClientRect();
  const at = (x: number, y: number) => ({
    clientX: box.left + box.width * x,
    clientY: box.top + box.height * y,
    pointerType: "mouse",
    isPrimary: true,
    button: 0,
  });
  act(() => {
    fireEvent.pointerDown(capture, at(0.1, 0.1));
  });
  const adds = vi.spyOn(Set.prototype, "add");
  act(() => {
    fireEvent.pointerMove(capture, at(0.9, 0.9));
  });
  const collected = adds.mock.calls.length;
  adds.mockRestore();
  return { container, collected };
}

describe("interval brush", () => {
  it("does not collect the selected rows without a listener", () => {
    const { container, collected } = brush({});
    expect(container.querySelector(".gg-brush")).not.toBeNull();
    expect(collected).toBeLessThan(ROWS / 4);
  });

  for (const name of ["onselect", "oninteraction"] as const)
    it(`gives each change to ${name}`, () => {
      const events: { phase?: string; keys?: readonly unknown[] }[] = [];
      brush({ [name]: (event: (typeof events)[number]) => events.push(event) });
      expect(events.map((event) => event.phase)).toEqual(["start", "change"]);
      expect(events[1].keys!.length).toBeGreaterThan(ROWS / 4);
    });
});
