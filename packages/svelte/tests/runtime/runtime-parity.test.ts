import { flushSync, mount, unmount } from "svelte";
import { describe, expect, it, vi } from "vitest";
import { aes, gg } from "@ggts-sh/spec";
import type { RenderModel } from "@ggts-sh/core";

import GGPlot from "../../src/lib/GGPlot.svelte";
import "../../src/lib/host-init.js";
import { createPlotInteraction } from "../../src/lib/interaction/controller.svelte.js";
import { render } from "../helpers/render.js";
import { until } from "../helpers/until.js";

const rows = [
  { id: "a", alt: "x", x: 1, y: 10, g: "A" },
  { id: "b", alt: "y", x: 2, y: 20, g: "B" },
];

describe("Svelte runtime parity (#2299)", () => {
  it("respects embedded spec width and height as fallback size", () => {
    const spec = {
      ...gg(rows, aes({ x: "x", y: "y" }))
        .geomPoint()
        .spec(),
      width: 512,
      height: 275,
    };
    const parent = document.createElement("div");
    parent.style.width = "0px";
    document.body.append(parent);
    const app = mount(GGPlot, { target: parent, props: { spec } });
    try {
      flushSync();
      const svg = parent.querySelector("svg.gg-plot")!;
      expect(svg.getAttribute("width")).toBe("512");
      expect(svg.getAttribute("height")).toBe("275");
    } finally {
      void unmount(app);
      parent.remove();
    }
  });

  it("keeps resetScales silent without emitting zoom events while clearing zoom", () => {
    const onzoom = vi.fn();
    const oninteraction = vi.fn();
    const interaction = createPlotInteraction();
    const scope = { keys: "rows", x: "x", y: "y" };
    const { component } = render(GGPlot, {
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" as const }],
      width: 480,
      height: 320,
      zoom: true,
      interaction,
      interactionScope: scope,
      onzoom,
      oninteraction,
    });
    flushSync();
    (component as { setZoom(domains: { x?: [number, number] }): void }).setZoom({ x: [1, 1.5] });
    flushSync();
    expect(interaction.zoom(scope)?.x).toEqual([1, 1.5]);
    onzoom.mockClear();
    oninteraction.mockClear();

    (component as { resetScales(): void }).resetScales();
    flushSync();
    expect(interaction.zoom(scope)).toEqual({});
    expect(onzoom).not.toHaveBeenCalled();
    expect(oninteraction).not.toHaveBeenCalled();
  });

  it("skips row-key resolution on legendFilter-only plots", () => {
    const identity = vi.fn((row: Record<string, unknown>) => String(row["id"]));
    render(GGPlot, {
      data: rows,
      aes: { x: "x", y: "y", color: "g" },
      layers: [{ geom: "point" as const }],
      width: 480,
      height: 320,
      // oxlint-disable-next-line typescript/no-deprecated -- testing row-key skip on filter-only plot
      key: identity,
      legendFilter: true,
    });
    flushSync();
    expect(identity).not.toHaveBeenCalled();
  });

  it("falls back ariaLabel to labs.title before generic sceneLabel", () => {
    const spec = gg(rows, aes({ x: "x", y: "y" }))
      .geomPoint()
      .labs({ title: "Quarterly Revenue" })
      .spec();
    const { container } = render(GGPlot, { spec, width: 480, height: 320, inspect: true });
    flushSync();
    expect(container.querySelector(".gg-capture")?.getAttribute("aria-label")).toBe(
      "Quarterly Revenue",
    );
    expect(container.querySelector("svg.gg-plot")?.getAttribute("aria-label")).toBe(
      "Quarterly Revenue",
    );
  });

  it("switches datumKey on unchanged data without emitting false unstable-key diagnostics", async () => {
    const ondiagnostic = vi.fn();
    const view = render(GGPlot, {
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" as const }],
      width: 480,
      height: 320,
      inspect: { mode: "exact" as const, identity: "id" },
      ondiagnostic,
    });
    flushSync();
    await view.rerender({ inspect: { mode: "exact" as const, identity: "alt" } });
    flushSync();
    expect(
      ondiagnostic.mock.calls.filter(
        ([d]: [{ code: string }]) => d.code === "INTERACTION_UNSTABLE_KEY",
      ),
    ).toEqual([]);
  });

  it("retains last positive container width when collapsing to zero", async () => {
    const models: RenderModel[] = [];
    const { container } = render(GGPlot, {
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" as const }],
      width: "container",
      height: 240,
      onrender: (m: RenderModel) => {
        models.push(m);
      },
    });
    container.style.width = "500px";
    await until(
      () =>
        container.querySelector<HTMLElement>(".gg-plot-root")?.dataset["ggReady"] === "true" &&
        models.at(-1)?.scene.width === 500,
    );
    expect(models.at(-1)?.scene.width).toBe(500);

    container.style.width = "0px";
    await until(
      () => container.querySelector<HTMLElement>(".gg-plot-root")?.dataset["ggReady"] === "false",
    );
    expect(models.at(-1)?.scene.width).toBe(500);
  });

  it("delivers once-only deduplicated wiring and high-cardinality diagnostics", async () => {
    const highCardRows = Array.from({ length: 20 }, (_, i) => ({
      id: `r${i}`,
      x: i,
      y: i,
      g: `group-${i}`,
    }));
    const ondiagnostic = vi.fn();
    const spec = gg(highCardRows, aes({ x: "x", y: "y", color: "g" }))
      .geomPoint()
      .spec();
    const view = render(GGPlot, {
      spec,
      width: 480,
      height: 320,
      interactionScope: { keys: "orphan" },
      onselect: () => {},
      inspect: true,
      ondiagnostic,
    });
    flushSync();
    await until(() => {
      const codes = ondiagnostic.mock.calls.map(([d]: [{ code: string }]) => d.code);
      return (
        codes.includes("INTERACTION_SCOPE_WITHOUT_CONTROLLER") &&
        codes.includes("INTERACTION_HANDLER_WITHOUT_CAPABILITY") &&
        codes.includes("INTERACTION_INSPECT_HIGH_CARDINALITY_DISCRETE")
      );
    });
    const count = (code: string) =>
      ondiagnostic.mock.calls.filter(([d]: [{ code: string }]) => d.code === code).length;
    await view.rerender({ height: 360 });
    flushSync();
    expect(count("INTERACTION_SCOPE_WITHOUT_CONTROLLER")).toBe(1);
    expect(count("INTERACTION_HANDLER_WITHOUT_CAPABILITY")).toBe(1);
    expect(count("INTERACTION_INSPECT_HIGH_CARDINALITY_DISCRETE")).toBe(1);
  });

  it("repaints canvas on local container class/style and documentElement style theme changes", async () => {
    const { container } = render(GGPlot, {
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" as const, render: "canvas" as const }],
      width: 480,
      height: 320,
    });
    flushSync();
    const root = container.querySelector<HTMLElement>(".gg-plot-root")!;
    const clear = vi.spyOn(CanvasRenderingContext2D.prototype, "clearRect");
    try {
      clear.mockClear();
      root.classList.add("local-theme");
      await until(() => clear.mock.calls.length > 0);

      const afterClass = clear.mock.calls.length;
      root.style.setProperty("--gg-paper", "#123456");
      await until(() => clear.mock.calls.length > afterClass);

      const afterLocalStyle = clear.mock.calls.length;
      document.documentElement.style.setProperty("--gg-paper", "#654321");
      await until(() => clear.mock.calls.length > afterLocalStyle);
    } finally {
      root.classList.remove("local-theme");
      root.style.removeProperty("--gg-paper");
      document.documentElement.style.removeProperty("--gg-paper");
      clear.mockRestore();
    }
  });

  it("reports ready after painting multiple canvas strata", async () => {
    const { container } = render(GGPlot, {
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [
        { geom: "point" as const, render: "canvas" as const },
        { geom: "line" as const, render: "svg" as const },
        { geom: "point" as const, render: "canvas" as const },
      ],
      width: 480,
      height: 320,
    });
    await until(
      () => container.querySelector<HTMLElement>(".gg-plot-root")?.dataset["ggReady"] === "true",
    );
    expect(container.querySelectorAll("canvas").length).toBe(2);
  });
});
