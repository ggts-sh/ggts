import { act, render, waitFor } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RenderModel } from "@ggts-sh/core";
import { getCanvasPainter, registerCanvasPainter } from "@ggts-sh/core/dom";

import { GGPlotStatic, GeomPoint, Labs, type GGPlotStaticHandle } from "../src/index.js";

const rows = [
  { x: 1, y: 10, cls: "a" },
  { x: 2, y: 20, cls: "b" },
  { x: 3, y: 15, cls: "a" },
  { x: 4, y: 25, cls: "b" },
];

describe("<GGPlotStatic> (browser)", () => {
  afterEach(() => {
    registerCanvasPainter(null);
  });

  it("renders declarative SVG marks, fires onrender, resets scales, and omits interaction chrome", async () => {
    const ref = createRef<GGPlotStaticHandle>();
    const onrender = vi.fn<(model: RenderModel) => void>();
    const { container } = render(
      <GGPlotStatic
        ref={ref}
        data={rows}
        aes={{ x: "x", y: "y", color: "cls" }}
        width={480}
        height={320}
        onrender={onrender}
      >
        <GeomPoint size={3} />
        <Labs title="Static Browser Plot" />
      </GGPlotStatic>,
    );
    const root = container.querySelector<HTMLDivElement>(".gg-plot-root");
    expect(root).not.toBeNull();
    await waitFor(() => {
      expect(root?.dataset.ggReady).toBe("true");
    });
    expect(container.querySelectorAll(".gg-points circle")).toHaveLength(4);
    expect(container.querySelector(".gg-interaction-overlay")).toBeNull();
    expect(container.querySelector(".gg-tooltip")).toBeNull();
    expect(container.querySelector(".gg-capture")).toBeNull();
    expect(container.querySelector(".gg-legend-chrome")).toBeNull();
    expect(onrender).toHaveBeenCalledTimes(1);
    const firstRunId = onrender.mock.calls[0]?.[0].runId;

    act(() => {
      ref.current?.resetScales();
    });
    await waitFor(() => {
      expect(onrender.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
    expect(onrender.mock.calls[1]?.[0].runId).not.toBe(firstRunId);
  });

  it("measures container width and marks ready", async () => {
    const { container } = render(
      <div style={{ width: 520 }}>
        <GGPlotStatic
          data={rows}
          aes={{ x: "x", y: "y", color: "cls" }}
          width="container"
          height={320}
        >
          <GeomPoint size={3} />
        </GGPlotStatic>
      </div>,
    );
    const root = container.querySelector<HTMLDivElement>(".gg-plot-root");
    expect(root?.classList.contains("gg-container-width")).toBe(true);
    await waitFor(() => {
      expect(root?.dataset.ggReady).toBe("true");
      expect(container.querySelector("svg.gg-plot")?.getAttribute("width")).toBe("520");
    });
  });

  it("lazy-loads canvas painter on demand, paints canvas, marks ready, and renders .gg-canvas-a11y", async () => {
    registerCanvasPainter(null);
    expect(getCanvasPainter()).toBeNull();
    const { container } = render(
      <GGPlotStatic data={rows} aes={{ x: "x", y: "y", color: "cls" }} width={480} height={320}>
        <GeomPoint size={3} render="canvas" />
      </GGPlotStatic>,
    );
    const root = container.querySelector<HTMLDivElement>(".gg-plot-root");
    expect(container.querySelector("canvas.gg-canvas")).not.toBeNull();
    await waitFor(() => {
      expect(getCanvasPainter()).not.toBeNull();
      expect(root?.dataset.ggReady).toBe("true");
      expect(container.querySelector(".gg-canvas-a11y")).not.toBeNull();
    });
  });
});
