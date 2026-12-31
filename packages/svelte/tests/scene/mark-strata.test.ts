import { fromAny } from "@total-typescript/shoehorn";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { GeometryBatch, RenderModel } from "@ggts-sh/core";
import type { Stratum } from "@ggts-sh/core/internal";
import { registerCanvasPainter } from "@ggts-sh/core/dom";

import { registerCanvas } from "../../src/lib/lean.js";
import MarkStrata from "../../src/lib/scene/MarkStrata.svelte";
import { render } from "../helpers/render.js";
import { until } from "../helpers/until.js";

function model(partial: {
  runId?: number;
  width?: number;
  height?: number;
  batches?: GeometryBatch[];
}): RenderModel {
  return fromAny<RenderModel>({
    runId: partial.runId ?? 1,
    scene: {
      width: partial.width ?? 80,
      height: partial.height ?? 40,
      theme: {
        interactionMuted: 0.35,
        paper: "none",
        fontFamily: "sans-serif",
        fontSize: 12,
        fontWeight: 400,
      },
      panels: [],
      batches: partial.batches ?? [],
      axes: {
        x: { ticks: [], title: "" },
        y: { ticks: [], title: "" },
      },
      legends: [],
      title: "",
      subtitle: "",
      caption: "",
    },
    layerBackends: [],
    candidates: { size: 0, candidate: () => null },
  });
}

const emptySvgStratum: Stratum = {
  backend: "svg",
  batches: [],
};

const emptyCanvasStratum: Stratum = {
  backend: "canvas",
  batches: [],
};

describe("MarkStrata", () => {
  afterEach(() => {
    registerCanvasPainter(null);
  });

  it("renders a single full SceneView for svg-only strata (no canvas sandwich)", () => {
    const { container } = render(MarkStrata, {
      model: model({}),
      strata: [emptySvgStratum],
      interactionMasks: [],
      a11yTableOpen: false,
      onA11yToggle: () => {},
      onPainted: () => {},
    });
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelector(".gg-svg-chrome-bottom")).toBeNull();
    expect(container.querySelector(".gg-plot")).not.toBeNull();
  });

  it("preserves document-order sandwich for interleaved canvas/svg strata", async () => {
    const { container } = render(MarkStrata, {
      model: model({}),
      strata: [emptyCanvasStratum, emptySvgStratum, emptyCanvasStratum],
      interactionMasks: [],
      a11yTableOpen: false,
      onA11yToggle: () => {},
      onPainted: () => {},
    });
    const root = container;
    const ordered = [
      ...root.querySelectorAll(
        ".gg-svg-chrome-bottom, canvas.gg-canvas, .gg-svg-marks, .gg-svg-chrome-top",
      ),
    ].map((el) => {
      if (el instanceof HTMLCanvasElement) return "canvas";
      if (el.classList.contains("gg-svg-chrome-bottom")) return "chrome-bottom";
      if (el.classList.contains("gg-svg-marks")) return "marks";
      if (el.classList.contains("gg-svg-chrome-top")) return "chrome-top";
      return el.className;
    });
    expect(ordered).toEqual(["chrome-bottom", "canvas", "marks", "canvas", "chrome-top"]);
    expect(root.querySelectorAll("canvas.gg-canvas").length).toBe(2);
    await until(() => root.querySelectorAll(".gg-canvas-a11y").length === 2);
  });

  it("does not call onPainted when canvas 2d context is unavailable", async () => {
    const onPainted = vi.fn();
    const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    try {
      render(MarkStrata, {
        model: model({ runId: 9 }),
        strata: [emptyCanvasStratum],
        interactionMasks: [],
        a11yTableOpen: false,
        onA11yToggle: () => {},
        onPainted,
      });
      await until(() => spy.mock.calls.length > 0);
      await Promise.resolve();
      expect(onPainted).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it("paints synchronously on mount when registerCanvas() is called first", () => {
    registerCanvas();
    const onPainted = vi.fn<(runId: number, stratumKey: string) => void>();
    render(MarkStrata, {
      model: model({ runId: 11 }),
      strata: [emptyCanvasStratum],
      interactionMasks: [],
      a11yTableOpen: false,
      onA11yToggle: () => {},
      onPainted,
    });
    expect(onPainted).toHaveBeenCalledWith(11, "canvas:0");
  });

  it("notifies onPainted with canvas:${si} keys after successful lazy load and paint", async () => {
    const onPainted = vi.fn<(runId: number, stratumKey: string) => void>();
    render(MarkStrata, {
      model: model({ runId: 3 }),
      strata: [emptyCanvasStratum, emptySvgStratum, emptyCanvasStratum],
      interactionMasks: [],
      a11yTableOpen: false,
      onA11yToggle: () => {},
      onPainted,
    });
    await until(() => onPainted.mock.calls.length >= 2);
    const keys = onPainted.mock.calls.map((call) => call[1]);
    expect(keys).toContain("canvas:0");
    expect(keys).toContain("canvas:2");
    expect(keys).not.toContain("canvas:1");
    for (const [runId] of onPainted.mock.calls) {
      expect(runId).toBe(3);
    }
  });

  it("repaints canvas when document or local container theme attributes flip", async () => {
    const onPainted = vi.fn<(runId: number, stratumKey: string) => void>();
    const container = document.createElement("div");
    document.body.append(container);
    try {
      render(MarkStrata, {
        model: model({ runId: 1 }),
        strata: [emptyCanvasStratum],
        container,
        interactionMasks: [],
        a11yTableOpen: false,
        onA11yToggle: () => {},
        onPainted,
      });
      await until(() => onPainted.mock.calls.length > 0);
      const afterMount = onPainted.mock.calls.length;

      const waitFrame = () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            resolve();
          });
        });

      document.documentElement.dataset["theme"] = "dark";
      await waitFrame();
      await Promise.resolve();
      const afterDocTheme = onPainted.mock.calls.length;
      expect(afterDocTheme).toBeGreaterThan(afterMount);

      document.documentElement.style.setProperty("--gg-paper", "#111");
      await waitFrame();
      await Promise.resolve();
      const afterDocStyle = onPainted.mock.calls.length;
      expect(afterDocStyle).toBeGreaterThan(afterDocTheme);

      container.classList.add("dark");
      await waitFrame();
      await Promise.resolve();
      const afterLocalClass = onPainted.mock.calls.length;
      expect(afterLocalClass).toBeGreaterThan(afterDocStyle);

      container.style.setProperty("--gg-paper", "#222");
      await waitFrame();
      await Promise.resolve();
      expect(onPainted.mock.calls.length).toBeGreaterThan(afterLocalClass);
    } finally {
      delete document.documentElement.dataset["theme"];
      document.documentElement.style.removeProperty("--gg-paper");
      container.remove();
    }
  });
});
