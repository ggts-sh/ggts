import { act, StrictMode } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createPlotInteraction,
  GGPlot,
  GeomPoint,
  type PlotInteractionController,
} from "../src/index.js";

afterEach(cleanup);

const N = 60;
const scope = { keys: "plot", x: "x", y: "y" };
const aes = { x: "x", y: "y", color: "y" };
const rowsOf = (scale: number) =>
  Array.from({ length: N }, (_, i) => ({ id: `r${i}`, x: i, y: ((i * 37) % 101) * scale }));

function chart(interaction: PlotInteractionController, scale = 1) {
  return (
    <GGPlot
      data={rowsOf(scale)}
      aes={aes}
      width={480}
      height={320}
      identity="id"
      interaction={interaction}
      interactionScope={scope}
    >
      <GeomPoint />
    </GGPlot>
  );
}

const circles = (container: HTMLElement) => [
  ...container.querySelectorAll<SVGCircleElement>(".gg-points circle"),
];

describe("work of an SVG chart", () => {
  it("builds plain circles without a parse of their text on a client mount", () => {
    const html = vi.spyOn(Element.prototype, "innerHTML", "set");
    const view = render(chart(createPlotInteraction()));
    const parses = html.mock.calls.filter(([markup]) => markup.includes("<circle")).length;
    html.mockRestore();
    expect(circles(view.container)).toHaveLength(N);
    expect(parses).toBe(0);
  });

  it("applies opacity and data-gg-focused attributes with minimal focus-order moves only for a mask and its removal", () => {
    const interaction = createPlotInteraction();
    const setAttr = vi.spyOn(Element.prototype, "setAttribute");
    const moves = vi.spyOn(Node.prototype, "insertBefore");
    const touchedAttrs = () => {
      const count = setAttr.mock.calls.filter(
        ([name]) => name === "opacity" || name === "data-gg-focused",
      ).length;
      setAttr.mockClear();
      return count;
    };
    try {
      const view = render(chart(interaction));
      const allCircles = circles(view.container);
      view.rerender(chart(interaction, 2));
      expect(touchedAttrs()).toBe(0);

      moves.mockClear();
      act(() => {
        interaction.setEmphasis(["r1"], { scope });
      });
      expect(touchedAttrs()).toBeGreaterThanOrEqual(N);
      expect(moves).toHaveBeenCalledTimes(1);
      expect(circles(view.container).at(-1)).toBe(allCircles[1]);
      expect(circles(view.container).at(-1)?.dataset["ggFocused"]).toBe("true");
      expect(
        circles(view.container).filter((mark) => mark.getAttribute("opacity") !== null),
      ).toHaveLength(N - 1);
      expect(circles(view.container).every((mark) => mark.style.opacity === "")).toBe(true);

      moves.mockClear();
      act(() => {
        interaction.setEmphasis(["r2"], { scope });
      });
      // r1 drops back to data order, r2 moves to the focused tail.
      expect(moves).toHaveBeenCalledTimes(2);
      expect(circles(view.container).at(-1)).toBe(allCircles[2]);

      moves.mockClear();
      act(() => {
        interaction.clearEmphasis({ scope });
      });
      expect(moves).toHaveBeenCalledTimes(1);
      expect(
        circles(view.container).filter((mark) => mark.getAttribute("opacity") !== null),
      ).toHaveLength(0);
      expect(
        circles(view.container).every((mark) => !Object.hasOwn(mark.dataset, "ggFocused")),
      ).toBe(true);
      expect(circles(view.container)).toEqual(allCircles);
      touchedAttrs();

      view.rerender(chart(interaction, 3));
      expect(touchedAttrs()).toBe(0);
    } finally {
      setAttr.mockRestore();
      moves.mockRestore();
    }
  });
});

describe("generated ids of an SVG chart", () => {
  const references = (svg: Element) =>
    [...svg.querySelectorAll("*")].flatMap((element) =>
      [...element.attributes].flatMap((attribute) =>
        [...attribute.value.matchAll(/url\(#([^)]+)\)/g)].map((match) => match[1]),
      ),
    );

  it("are unique in the page and resolve in their own chart, also after new data", () => {
    const interaction = createPlotInteraction();
    const pair = (scale: number) => (
      <StrictMode>
        {chart(interaction, scale)}
        {chart(interaction, scale)}
      </StrictMode>
    );
    const view = render(pair(1));
    const check = () => {
      const ids = [...view.container.querySelectorAll("svg [id]")].map((element) => element.id);
      expect(new Set(ids).size).toBe(ids.length);
      const charts = [...view.container.querySelectorAll(".gg-svg-host > svg")];
      expect(charts).toHaveLength(2);
      for (const svg of charts) {
        const used = references(svg);
        // One clip path and one color ramp.
        expect(new Set(used).size).toBeGreaterThanOrEqual(2);
        for (const id of used) expect(svg.querySelector(`[id="${id}"]`)).not.toBeNull();
      }
    };
    check();
    view.rerender(pair(50));
    check();
  });
});
