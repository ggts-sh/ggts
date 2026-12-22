/**
 * The tooltip stays visible and moves smoothly while the pointer moves. The
 * Svelte host has the same suite.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";

import { GGPlot, GeomCol, GeomLine, Inspect, type GGPlotProps } from "../src/index.js";

const usage = [
  { day: "Mon", tokens: 90 },
  { day: "Tue", tokens: 10 },
  { day: "Wed", tokens: 60 },
];
const jagged = Array.from({ length: 21 }, (_, x) => ({ x, tokens: (x * 37) % 100 }));

function mount(geom: "col" | "line", width = 240) {
  const onrender = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
  const { container } = render(
    <GGPlot
      data={geom === "col" ? usage : jagged}
      aes={{ x: geom === "col" ? "day" : "x", y: "tokens" }}
      width={width}
      height={200}
      onrender={onrender}
    >
      {geom === "col" ? <GeomCol /> : <GeomLine />}
      <Inspect />
    </GGPlot>,
  );
  const panel = onrender.mock.calls.at(-1)?.[0].scene.panels[0];
  if (panel === undefined) throw new Error("missing panel");
  const capture = container.querySelector<HTMLElement>(".gg-capture")!;
  const at = (x: number, y: number) => {
    const rect = capture.getBoundingClientRect();
    return { clientX: rect.left + x, clientY: rect.top + y };
  };
  const card = () => container.querySelector<HTMLElement>(".gg-tooltip");
  return {
    container,
    capture,
    at,
    card,
    panel,
    move: (x: number, y: number) => fireEvent.pointerMove(capture, at(x, y)),
    offset: (x: number, y: number) => {
      const plot = capture.getBoundingClientRect();
      const rect = card()!.getBoundingClientRect();
      return { x: rect.left - plot.left - x, y: rect.top - plot.top - y };
    },
  };
}

describe("tooltip stability", () => {
  it("passes from bar to bar without a gap, above the short bars too", () => {
    const { panel, move, card } = mount("col");
    const seen: string[] = [];
    let first: HTMLElement | null = null;
    for (let x = panel.x + 2; x < panel.x + panel.width; x += 6) {
      move(x, panel.y + 4);
      first ??= card();
      expect(card()).toBe(first);
      const day = /Mon|Tue|Wed/.exec(card()!.textContent)![0];
      if (seen.at(-1) !== day) seen.push(day);
    }
    expect(seen).toEqual(["Mon", "Tue", "Wed"]);
  });

  it("follows the pointer along one bar, and across a jagged line", () => {
    for (const geom of ["col", "line"] as const) {
      const { panel, move, offset } = mount(geom);
      for (const [dx, dy] of [
        [20, 120],
        [24, 80],
        [60, 40],
      ] as const) {
        move(panel.x + dx, panel.y + dy);
        expect(offset(panel.x + dx, panel.y + dy).x).toBeCloseTo(10, 0);
        expect(offset(panel.x + dx, panel.y + dy).y).toBeCloseTo(10, 0);
      }
    }
  });

  it("extends past a small chart and past a container that clips", () => {
    const { container, capture, panel, move, card } = mount("col", 130);
    container.style.cssText = "width:130px;height:200px;overflow:hidden";
    move(panel.x + panel.width - 4, panel.y + 60);
    expect(card()!.getBoundingClientRect().right).toBeGreaterThan(
      capture.getBoundingClientRect().right,
    );
    expect(card()!.matches(":popover-open")).toBe(true);
  });

  it("closes a pinned card on the second tap", () => {
    const { capture, panel, at, card } = mount("col");
    const touch = { ...at(panel.x + 10, panel.y + 60), pointerType: "touch" };
    const tap = () => {
      fireEvent.pointerDown(capture, touch);
      fireEvent.pointerUp(capture, touch);
    };
    tap();
    expect(card()?.classList.contains("gg-tooltip-pinned")).toBe(true);
    tap();
    expect(card()).toBeNull();
  });

  it("keeps a pinned card in place, and puts it beside the mark for the keyboard", () => {
    const { capture, panel, at, move, card, offset } = mount("col");
    const point = [panel.x + 20, panel.y + 100] as const;
    move(...point);
    fireEvent.pointerDown(capture, at(...point));
    fireEvent.pointerUp(capture, at(...point));
    expect(card()!.classList.contains("gg-tooltip-pinned")).toBe(true);
    move(point[0], point[1] - 40);
    expect(offset(...point).y).toBeCloseTo(10, 0);

    fireEvent.keyDown(capture, { key: "Escape" });
    move(panel.x + 5, panel.y + 5);
    fireEvent.keyDown(capture, { key: "ArrowRight" });
    expect(card()!.textContent).toContain("Tue");
    expect(offset(panel.x + 5, panel.y + 5).y).toBeGreaterThan(30);
  });
});
