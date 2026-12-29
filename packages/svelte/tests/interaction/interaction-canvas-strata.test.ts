import type { RenderModel } from "@ggts-sh/core";
import { describe, expect, it } from "vitest";
import { withGrammarAsSpec } from "../helpers/ggplot-input.js";

import GGPlot from "../../src/lib/GGPlot.svelte";
import { createPlotInteraction } from "../../src/lib/index.js";
import "../../src/lib/host-init.js";
import { render } from "../helpers/render.js";
import { until } from "../helpers/until.js";
import { rows, size } from "./interaction-harness.js";

describe("canvas strata (decision 0006 graduated)", () => {
  const canvasProps = {
    data: rows,
    aes: { x: "x", y: "y" },
    layers: [
      {
        geom: "point" as const,
        render: "canvas" as const,
        params: { size: 6 },
      },
    ],
    theme: "light" as const,
    ...size,
  };

  it("builds the strata sandwich and paints marks onto the canvas (readback)", async () => {
    const { container } = render(GGPlot, canvasProps);
    const root = container.querySelector<HTMLElement>(".gg-plot-root")!;
    const canvas = container.querySelector<HTMLCanvasElement>("canvas.gg-canvas");
    expect(canvas).not.toBeNull();
    // Sandwich: chrome-bottom svg BEFORE the canvas, chrome-top svg after.
    const kids = [...root.children].map((el) => el.getAttribute("class") ?? "");
    const canvasIdx = kids.findIndex((c) => c.includes("gg-canvas"));
    expect(kids.slice(0, canvasIdx).some((c) => c.includes("gg-svg-chrome-bottom"))).toBe(true);
    expect(kids.slice(canvasIdx + 1).some((c) => c.includes("gg-svg-chrome-top"))).toBe(true);
    // No SVG mark elements for the canvas layer.
    expect(container.querySelectorAll("circle")).toHaveLength(0);
    // Readiness waits for the canvas first paint.
    await until(() => root.dataset["ggReady"] === "true");
    // Pixel readback at a mark position (points batch panel-local coords).
    const el = canvas as HTMLCanvasElement;
    const ctx = el.getContext("2d", { willReadFrequently: true })!;
    const dpr = window.devicePixelRatio || 1;
    let painted = 0;
    const data = ctx.getImageData(0, 0, el.width, el.height).data;
    for (let i = 3; i < data.length; i += 4) painted += (data[i] ?? 0) > 0 ? 1 : 0;
    // Four points of radius 6 -> at least ~4 * pi * 36 device px painted.
    expect(painted).toBeGreaterThan(4 * 3 * 36 * dpr * dpr * 0.5);
  });

  it("no z-index anywhere; strata are pointer-inert and legend overlays follow capture", async () => {
    const { container } = render(GGPlot, {
      ...canvasProps,
      data: rows.map((row, index) => ({ ...row, group: index % 2 === 0 ? "a" : "b" })),
      aes: { x: "x", y: "y", color: "group" },
      inspect: true,
      legendFocus: true,
      legendFilter: true,
    });
    await until(() => container.querySelector(".gg-legend-target") !== null);
    container.querySelector<HTMLButtonElement>(".gg-legend-target")!.click();
    await until(() => container.querySelector(".gg-legend-clear") !== null);
    await until(() => container.querySelector(".gg-legend-filters") !== null);
    const root = container.querySelector<HTMLElement>(".gg-plot-root")!;
    for (const el of root.querySelectorAll(".gg-stratum, canvas")) {
      expect(getComputedStyle(el).zIndex).toBe("auto");
      expect(getComputedStyle(el).pointerEvents).toBe("none");
    }
    expect(container.querySelectorAll(".gg-legend-target").length).toBeGreaterThan(0);
    for (const el of container.querySelectorAll(
      ".gg-legend-chrome, .gg-legend-targets, .gg-legend-target, .gg-legend-clear, .gg-legend-filters, .gg-area-instruction, .gg-empty-state, .gg-capability-status",
    )) {
      expect(getComputedStyle(el).zIndex).toBe("auto");
    }
    const capture = root.querySelector(".gg-capture")!;
    expect(getComputedStyle(capture).pointerEvents).toBe("auto");
    const rootChildren = [...root.children];
    expect(rootChildren.indexOf(capture)).toBeGreaterThan(
      rootChildren.indexOf(root.querySelector("canvas.gg-canvas")!),
    );
    const legendChrome = root.querySelector(".gg-legend-chrome")!;
    expect(rootChildren.indexOf(legendChrome)).toBeGreaterThan(rootChildren.indexOf(capture));
    const filters = container.querySelector(".gg-legend-filters")!;
    expect(root.contains(filters)).toBe(false);
    expect(
      capture.compareDocumentPosition(filters) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("canvas a11y block: role img + label + data table behind a toggle", async () => {
    const { container } = render(GGPlot, canvasProps);
    await until(() => container.querySelector(".gg-canvas-a11y") !== null);
    const block = container.querySelector(".gg-canvas-a11y")!;
    expect(block.getAttribute("role")).toBe("img");
    expect(block.getAttribute("aria-label")).toContain("canvas-rendered marks");
    const style = getComputedStyle(block);
    expect(style.display).not.toBe("none");
    expect(style.visibility).not.toBe("hidden");
    const toggle = container.querySelector<HTMLButtonElement>(".gg-a11y-toggle")!;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    toggle.click();
    await until(() => container.querySelector(".gg-a11y-table") !== null);
    const table = container.querySelector(".gg-a11y-table")!;
    expect(table.querySelectorAll("tbody tr")).toHaveLength(4);
    expect([...table.querySelectorAll("th")].map((t) => t.textContent)).toEqual(["x", "y"]);
  });

  it("canvas a11y open state is shared across interleaved canvas strata", async () => {
    // canvas → svg → canvas yields two canvas strata (contiguous same-backend merges).
    const { container } = render(
      GGPlot,
      withGrammarAsSpec({
        data: rows,
        aes: { x: "x", y: "y" },
        layers: [
          { geom: "point" as const, render: "canvas" as const, params: { size: 6 } },
          { geom: "line" as const },
          { geom: "point" as const, render: "canvas" as const, params: { size: 4 } },
        ],
        theme: "light" as const,
        ...size,
      }),
    );
    await until(() => container.querySelectorAll(".gg-a11y-toggle").length === 2);
    const toggles = [...container.querySelectorAll<HTMLButtonElement>(".gg-a11y-toggle")];
    expect(toggles).toHaveLength(2);
    expect(toggles.every((t) => t.getAttribute("aria-expanded") === "false")).toBe(true);
    expect(container.querySelectorAll(".gg-a11y-table")).toHaveLength(0);
    toggles[0]?.click();
    await until(() => container.querySelectorAll(".gg-a11y-table").length === 2);
    expect(
      [...container.querySelectorAll(".gg-a11y-toggle")].every(
        (t) => t.getAttribute("aria-expanded") === "true",
      ),
    ).toBe(true);
  });

  it("refreshes canvas focus on theme changes without reprojecting the SVG focus", async () => {
    const interaction = createPlotInteraction<string>();
    const scope = { keys: "row-id" } as const;
    const observed: { model?: RenderModel } = {};
    const data = rows.map((row, index) => ({
      ...row,
      id: `mark-${String(index)}`,
      label: `label-${String(index)}`,
      panel: index < 2 ? "left" : "right",
    }));
    const { container } = render(
      GGPlot,
      withGrammarAsSpec({
        ...canvasProps,
        data,
        layers: [
          ...canvasProps.layers,
          { geom: "text" as const, aes: { label: { field: "label" } } },
        ],
        facet: { wrap: { field: "panel" }, ncol: 2 },
        interaction,
        interactionScope: scope,
        onrender: (model: RenderModel) => {
          observed.model = model;
        },
      }),
    );

    interaction.setEmphasis(["mark-0"], { scope });
    const focusedLabels = () =>
      [...container.querySelectorAll(".gg-svg-marks [data-gg-focused=true]")].map(
        (mark) => mark.textContent,
      );
    await until(() => focusedLabels().includes("label-0"));
    const initialLabels = focusedLabels();
    const canvas = container.querySelector<HTMLCanvasElement>("canvas.gg-canvas");
    const batches = observed.model?.scene.batches;
    if (canvas === null || batches === undefined) throw new Error("Expected a mixed plot");
    const before = canvas.toDataURL();
    for (const kind of ["glyphs", "points"] as const) {
      const a = batches.findIndex((batch) => batch.kind === kind && batch.panelIndex === 0);
      const b = batches.findIndex((batch) => batch.kind === kind && batch.panelIndex === 1);
      const first = batches[a];
      const second = batches[b];
      if (first === undefined || second === undefined) throw new Error("Expected both panels");
      batches[a] = second;
      batches[b] = first;
    }

    const { dataset } = document.documentElement;
    const theme = dataset["theme"];
    try {
      dataset["theme"] = "mask-projection-test";
      await until(() => canvas.toDataURL() !== before);
      expect(focusedLabels()).toEqual(initialLabels);
    } finally {
      if (theme === undefined) delete dataset["theme"];
      else dataset["theme"] = theme;
    }
  });

  it('a11y "force-svg" keeps marks in SVG with one virtual-navigation surface', () => {
    const { container } = render(GGPlot, {
      ...canvasProps,
      a11y: "force-svg",
      inspect: true,
    });
    expect(container.querySelector("canvas")).toBeNull();
    const circles = container.querySelectorAll("circle[tabindex='0']");
    expect(circles).toHaveLength(0);
    expect(container.querySelectorAll(".gg-capture[tabindex='0']")).toHaveLength(1);
  });
});
