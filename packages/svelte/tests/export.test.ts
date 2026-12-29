import { fromAny } from "@total-typescript/shoehorn";
import { describe, expect, it } from "vitest";
import type { ExportPngOptions, ExportSvgOptions } from "@ggts-sh/core/export";

import GGPlot from "../src/lib/GGPlot.svelte";
import "../src/lib/host-init.js";
import { render } from "./helpers/render.js";

const rows = [
  { x: 1, y: 10 },
  { x: 2, y: 20 },
  { x: 3, y: 15 },
];

type ExportHandle = {
  exportSvg(options?: ExportSvgOptions): Promise<string>;
  exportPng(options?: ExportPngOptions): Promise<Blob>;
};

function renderPlot() {
  const view = render(GGPlot, {
    data: rows,
    aes: { x: "x", y: "y" },
    layers: [{ geom: "point" as const }],
    width: 480,
    height: 320,
    inspect: true,
  });
  return { plot: fromAny<{ component: ExportHandle }>(view).component, view };
}

describe("client plot export", () => {
  it("exports clean standalone SVG with computed colors and reflowed dimensions", async () => {
    const { plot, view } = renderPlot();
    view.container.style.setProperty("--gg-ink", "#123456");
    const excluded = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    excluded.dataset.exportExclude = "";
    view.container.querySelector("svg.gg-plot")!.append(excluded);

    const source = await plot.exportSvg({ width: 1200, height: 800, background: "#fafafa" });
    const exported = new DOMParser().parseFromString(source, "image/svg+xml");

    expect(exported.querySelector("parsererror")).toBeNull();
    expect(exported.documentElement.getAttribute("width")).toBe("1200");
    expect(exported.documentElement.getAttribute("height")).toBe("800");
    expect(exported.documentElement.getAttribute("viewBox")).toBe("0 0 1200 800");
    expect(source).not.toContain("var(--gg-");
    expect(source).toContain("#123456");
    expect(exported.querySelector(".gg-interaction-overlay")).toBeNull();
    expect(exported.querySelector("[data-export-exclude]")).toBeNull();
    expect(exported.querySelector(".gg-paper")?.getAttribute("fill")).toBe("#fafafa");
  });

  it("uses current geometry and 2× scale by default for PNG", async () => {
    const { plot } = renderPlot();
    const blob = await plot.exportPng();
    const bytes = new DataView(await blob.arrayBuffer());

    expect(blob.type).toBe("image/png");
    expect(bytes.getUint32(16)).toBe(960);
    expect(bytes.getUint32(20)).toBe(640);
  });

  it("rejects exportSvg and exportPng when no rendered plot root exists", async () => {
    const { plot, view } = renderPlot();
    view.unmount();

    await expect(plot.exportSvg()).rejects.toThrow("Plot export requires a rendered plot.");
    await expect(plot.exportPng()).rejects.toThrow("Plot export requires a rendered plot.");
  });
});
