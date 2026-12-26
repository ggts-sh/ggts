// Enforce Trusted Types for this test file so any raw innerHTML / dangerouslySetInnerHTML throws.
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { createPlotInteraction, GGPlot, GeomPoint, GeomText } from "../src/index.js";

const { trustedTypes } = globalThis as {
  trustedTypes?: { createPolicy(name: string, rules: unknown): unknown };
};

const hydrateChart = (
  <GGPlot
    data={[
      { id: "a", x: 1, y: 10 },
      { id: "b", x: 2, y: 20 },
    ]}
    aes={{ x: "x", y: "y" }}
    width={320}
    height={240}
  >
    <GeomPoint />
  </GGPlot>
);

let hydrateHost: HTMLDivElement;

afterEach(cleanup);

describe.runIf(trustedTypes !== undefined)("React GGPlot under Trusted Types", () => {
  beforeAll(() => {
    hydrateHost = document.createElement("div");
    hydrateHost.innerHTML = renderToString(hydrateChart);
    document.body.append(hydrateHost);
    const rule = document.createElement("meta");
    rule.httpEquiv = "Content-Security-Policy";
    rule.content = "require-trusted-types-for 'script'; trusted-types *";
    document.head.append(rule);
  });

  it("mounts, updates, and masks SVG and canvas-sandwich plots without innerHTML", () => {
    expect(() => {
      document.createElement("div").innerHTML = "<b></b>";
    }).toThrow(TypeError);
    const refused = vi.spyOn(trustedTypes!, "createPolicy").mockImplementation(() => {
      throw new TypeError("not in the list of allowed policies");
    });
    try {
      const svgRows = [
        { id: "a", x: 1, y: 10 },
        { id: "b", x: 2, y: 20 },
        { id: "c", x: 3, y: 15 },
      ];
      const svgInteraction = createPlotInteraction();
      const scope = { keys: "tt", x: "x", y: "y" };
      const specPlot = (bump: number) => (
        <GGPlot
          spec={{
            data: { values: svgRows.map((row) => ({ ...row, y: row.y + bump })) },
            aes: { x: "x", y: "y" },
            layers: [{ geom: "point" }],
          }}
          width={320}
          height={240}
          identity="id"
          interaction={svgInteraction}
          interactionScope={scope}
        />
      );
      const svgView = render(specPlot(0));
      expect(svgView.container.querySelectorAll(".gg-points circle")).toHaveLength(3);
      svgView.rerender(specPlot(5));
      expect(svgView.container.querySelectorAll(".gg-points circle")).toHaveLength(3);
      act(() => {
        svgInteraction.setEmphasis(["a"], { scope });
      });
      const circles = [...svgView.container.querySelectorAll<SVGElement>(".gg-points circle")];
      expect(circles.at(-1)?.dataset["ggFocused"]).toBe("true");
      expect(circles[0]?.getAttribute("opacity")).toBe("0.36");

      const canvasRows = Array.from({ length: 2100 }, (_, i) => ({
        id: `r${i}`,
        x: i,
        y: (i * 19) % 97,
        label: i < 2 ? `L${i}` : "",
      }));
      const canvasInteraction = createPlotInteraction();
      const canvasView = render(
        <GGPlot
          data={canvasRows}
          aes={{ x: "x", y: "y" }}
          width={320}
          height={240}
          identity="id"
          interaction={canvasInteraction}
          interactionScope={scope}
        >
          <GeomPoint />
          <GeomText aes={{ label: "label" }} />
        </GGPlot>,
      );
      expect(canvasView.container.querySelector("canvas")).not.toBeNull();
      act(() => {
        canvasInteraction.setEmphasis(["r0"], { scope });
      });
      const texts = [...canvasView.container.querySelectorAll<SVGElement>(".gg-batch text")];
      expect(texts.at(-1)?.textContent).toBe("L0");
      expect(texts.at(-1)?.dataset["ggFocused"]).toBe("true");
      expect(texts[0]?.getAttribute("opacity")).toBe("0.36");

      // Same-signature data update while focus-raised keeps each datum paired with its node.
      svgView.rerender(specPlot(12));
      const updated = [...svgView.container.querySelectorAll<SVGElement>(".gg-points circle")];
      expect(updated.at(-1)?.dataset["ggFocused"]).toBe("true");
      const focusedX = Number(updated.at(-1)?.getAttribute("cx"));
      const minX = Math.min(...updated.map((el) => Number(el.getAttribute("cx"))));
      expect(focusedX).toBe(minX);
      act(() => {
        svgInteraction.clearEmphasis({ scope });
      });
      const restored = [...svgView.container.querySelectorAll<SVGElement>(".gg-points circle")];
      expect(Number(restored[0]?.getAttribute("cx"))).toBe(minX);
      expect(restored.every((el) => !Object.hasOwn(el.dataset, "ggFocused"))).toBe(true);
    } finally {
      refused.mockRestore();
    }
  });

  it("hydrates SSR output under Trusted Types without replacing the SVG node", async () => {
    const refused = vi.spyOn(trustedTypes!, "createPolicy").mockImplementation(() => {
      throw new TypeError("not in the list of allowed policies");
    });
    const ssrSvg = hydrateHost.querySelector("svg.gg-plot");
    let root: ReturnType<typeof hydrateRoot>;
    try {
      const recovered: unknown[] = [];
      await act(async () => {
        root = hydrateRoot(hydrateHost, hydrateChart, {
          onRecoverableError(err) {
            recovered.push(err);
          },
        });
        await Promise.resolve();
      });
      expect(recovered).toEqual([]);
      expect(hydrateHost.querySelector("svg.gg-plot")).toBe(ssrSvg);
      expect(hydrateHost.querySelectorAll(".gg-points circle")).toHaveLength(2);
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
    } finally {
      hydrateHost.remove();
      refused.mockRestore();
    }
  });
});
