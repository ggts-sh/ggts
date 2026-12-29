import { afterEach, describe, expect, it, vi } from "vitest";
import { getCanvasPainter, registerCanvasPainter } from "@ggts-sh/core/dom";
import type { RenderModel } from "@ggts-sh/core";

import StaticBrowserFixture from "./fixtures/StaticBrowserFixture.svelte";
import { render } from "./helpers/render.js";
import { until } from "./helpers/until.js";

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
    const onrender = vi.fn<(model: RenderModel) => void>();
    const { container, component } = render(StaticBrowserFixture, {
      data: rows,
      width: 480,
      height: 320,
      onrender,
    });
    const root = container.querySelector<HTMLDivElement>(".gg-plot-root");
    expect(root).not.toBeNull();
    await until(() => root?.dataset.ggReady === "true");
    expect(container.querySelectorAll(".gg-points circle")).toHaveLength(4);
    expect(container.querySelector(".gg-interaction-overlay")).toBeNull();
    expect(container.querySelector(".gg-tooltip")).toBeNull();
    expect(container.querySelector(".gg-capture")).toBeNull();
    expect(container.querySelector(".gg-legend-targets")).toBeNull();
    expect(onrender).toHaveBeenCalledTimes(1);
    const firstRunId = onrender.mock.calls[0]?.[0].runId;

    (component as { resetScales(): void }).resetScales();
    await until(() => onrender.mock.calls.length >= 2);
    expect(onrender.mock.calls[1]?.[0].runId).not.toBe(firstRunId);
  });

  it("measures container width and marks ready", async () => {
    const { container } = render(StaticBrowserFixture, {
      data: rows,
      width: "container",
      height: 320,
      wrapperWidth: 520,
    });
    const root = container.querySelector<HTMLDivElement>(".gg-plot-root");
    expect(root?.classList.contains("gg-container-width")).toBe(true);
    await until(
      () =>
        root?.dataset.ggReady === "true" &&
        container.querySelector("svg.gg-plot")?.getAttribute("width") === "520",
    );
  });

  it("lazy-loads canvas painter on demand, paints canvas, marks ready, and renders CanvasA11y", async () => {
    registerCanvasPainter(null);
    expect(getCanvasPainter()).toBeNull();
    const { container } = render(StaticBrowserFixture, {
      data: rows,
      width: 480,
      height: 320,
      canvas: true,
    });
    const root = container.querySelector<HTMLDivElement>(".gg-plot-root");
    expect(container.querySelector("canvas.gg-canvas")).not.toBeNull();
    await until(
      () =>
        getCanvasPainter() !== null &&
        root?.dataset.ggReady === "true" &&
        container.querySelector(".gg-canvas-a11y") !== null,
    );
  });
});
