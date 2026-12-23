import { describe, expect, it } from "vitest";

import type { RenderModel } from "@ggts-sh/core";
import GGPlot from "../../src/lib/GGPlot.svelte";
import "../../src/lib/host-init.js";
import { render } from "../helpers/render.js";
import { until } from "../helpers/until.js";
import { rows, size } from "./interaction-harness.js";

describe("point selection without a tool rail", () => {
  it("hovers to inspect, clicks to toggle point selection, clears via Delete, and never mounts a tool rail", async () => {
    let model: RenderModel | null = null;
    const selections: Array<{ phase: string; keys: readonly PropertyKey[] }> = [];
    const inspections: Array<{ phase: string }> = [];
    const { container } = render(GGPlot, {
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" }],
      key: "x",
      inspect: true,
      select: "point",
      oninspect: (event: { phase: string }) => inspections.push(event),
      onselect: (event: { phase: string; keys: readonly PropertyKey[] }) => selections.push(event),
      onrender: (next: RenderModel) => (model = next),
      ...size,
    });

    expect(container.querySelector(".gg-tool-rail")).toBeNull();
    expect(container.querySelector(".gg-plot-root")?.classList.contains("gg-with-tool-rail")).toBe(
      false,
    );

    const candidate = model!.candidates.candidate(0)!;
    const capture = container.querySelector<HTMLElement>(".gg-capture")!;
    const rect = capture.getBoundingClientRect();
    const clientX = rect.left + (candidate.x / size.width) * rect.width;
    const clientY = rect.top + (candidate.y / size.height) * rect.height;

    capture.dispatchEvent(
      new PointerEvent("pointermove", {
        clientX,
        clientY,
        pointerType: "mouse",
        bubbles: true,
      }),
    );
    await until(() => container.querySelector(".gg-tooltip") !== null);
    expect(container.querySelector(".gg-tooltip")?.textContent).not.toContain("Click to pin");
    expect(inspections.some((event) => event.phase === "change")).toBe(true);

    capture.dispatchEvent(
      new MouseEvent("click", {
        clientX,
        clientY,
        bubbles: true,
      }),
    );
    await until(() => selections.length === 1);
    expect(selections[0]?.keys).toEqual([1]);
    expect(container.querySelector(".gg-selected-ring")).not.toBeNull();
    expect(container.querySelector(".gg-tool-rail")).toBeNull();

    capture.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    await until(() => selections.length === 2);
    expect(selections[1]).toMatchObject({ phase: "clear", keys: [] });
    expect(container.querySelector(".gg-selected-ring")).toBeNull();
  });

  it("selects the bar shown by hover when clicking the middle of its body", async () => {
    const inspections: Array<{
      phase: string;
      focus: { sourceKeys: readonly PropertyKey[] };
    }> = [];
    const selections: Array<{ keys: readonly PropertyKey[] }> = [];
    const { container } = render(GGPlot, {
      data: [{ id: "tall", x: "A", y: 100 }],
      aes: { x: "x", y: "y" },
      layers: [{ geom: "col" }],
      inspect: true,
      select: "point",
      oninspect: (event: { phase: string; focus: { sourceKeys: readonly PropertyKey[] } }) => {
        if (event.phase === "change") inspections.push(event);
      },
      onselect: (event: { keys: readonly PropertyKey[] }) => selections.push(event),
      ...size,
    });

    const bar = container.querySelector(".gg-rects rect")!;
    const x = Number(bar.getAttribute("x")) + Number(bar.getAttribute("width")) / 2;
    const y = Number(bar.getAttribute("y")) + Number(bar.getAttribute("height")) / 2;
    const capture = container.querySelector<HTMLElement>(".gg-capture")!;
    const bounds = capture.getBoundingClientRect();
    const clientX = bounds.left + (x / size.width) * bounds.width;
    const clientY = bounds.top + (y / size.height) * bounds.height;

    capture.dispatchEvent(
      new PointerEvent("pointermove", {
        clientX,
        clientY,
        pointerType: "mouse",
        bubbles: true,
      }),
    );
    await until(() => inspections.length === 1);
    capture.dispatchEvent(new MouseEvent("click", { clientX, clientY, bubbles: true }));

    await until(() => selections.length === 1);
    expect(inspections[0]?.focus.sourceKeys).toEqual(["tall"]);
    expect(selections[0]?.keys).toEqual(inspections[0]?.focus.sourceKeys);
  });

  it("never renders a tool rail or bounds editor when combining inspect, interval selection, and zoom", () => {
    const { container } = render(GGPlot, {
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" }],
      key: "x",
      inspect: true,
      select: "interval",
      zoom: true,
      ...size,
    });

    expect(container.querySelector(".gg-tool-rail")).toBeNull();
    expect(container.querySelector("[role='toolbar']")).toBeNull();
    expect(container.querySelector(".gg-bounds-editor")).toBeNull();
    expect(container.querySelector(".gg-plot-root")?.classList.contains("gg-with-tool-rail")).toBe(
      false,
    );
  });
});
