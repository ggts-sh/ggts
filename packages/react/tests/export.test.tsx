import { createRef } from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { GGPlot, type GGPlotHandle } from "../src/index.js";

const rows = [
  { x: 1, y: 10 },
  { x: 2, y: 20 },
  { x: 3, y: 15 },
];

function renderPlot() {
  const plot = createRef<GGPlotHandle>();
  const view = render(
    <GGPlot
      ref={plot}
      data={rows}
      aes={{ x: "x", y: "y" }}
      layers={[{ geom: "point" }]}
      width={480}
      height={320}
      inspect={true}
    />,
  );
  return { plot: plot.current!, view };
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

  it("preserves nested color-function fallbacks when host variables override them", async () => {
    const plot = createRef<GGPlotHandle>();
    const view = render(
      <GGPlot
        ref={plot}
        spec={{
          edition: 1,
          data: { values: rows },
          aes: { x: { field: "x" }, y: { field: "y" } },
          layers: [{ geom: "point" }],
        }}
        width={480}
        height={320}
      />,
    );
    view.container.style.setProperty("--gg-grid", "#654321");

    const exported = new DOMParser().parseFromString(
      await plot.current!.exportSvg(),
      "image/svg+xml",
    );
    expect(exported.querySelector(".gg-grid")?.getAttribute("stroke")).toBe("#654321");
  });

  it("rasterizes reflowed SVG at the requested pixel scale", async () => {
    const { plot } = renderPlot();
    const blob = await plot.exportPng({ width: 1200, height: 800, scale: 2 });
    const bytes = new DataView(await blob.arrayBuffer());

    expect(blob.type).toBe("image/png");
    expect(bytes.getUint32(16)).toBe(2400);
    expect(bytes.getUint32(20)).toBe(1600);
  });

  it("rejects exportSvg and exportPng when no rendered plot root exists", async () => {
    const { plot, view } = renderPlot();
    view.unmount();

    await expect(plot.exportSvg()).rejects.toThrow("Plot export requires a rendered plot.");
    await expect(plot.exportPng()).rejects.toThrow("Plot export requires a rendered plot.");
  });
});
