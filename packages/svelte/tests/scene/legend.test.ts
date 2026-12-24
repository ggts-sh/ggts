import {
  resolveTheme,
  type SceneDiscreteLegend,
  type SceneRampLegend,
  type SceneStepsLegend,
} from "@ggts-sh/core";
import { describe, expect, it } from "vitest";

import LegendHarness from "../fixtures/LegendHarness.svelte";
import { render } from "../helpers/render.js";

const theme = resolveTheme({ name: "light" });

describe("Legend scene rendering", () => {
  it("renders wrapped discrete labels as measured tspans", () => {
    const legend: SceneDiscreteLegend = {
      type: "discrete",
      scale: "color",
      title: "Group",
      position: "bottom",
      direction: "horizontal",
      x: 0,
      y: 0,
      width: 160,
      height: 72,
      swatchSize: 10,
      entries: [
        {
          value: "long",
          label: "A long category label",
          fullLabel: "A long category label",
          lines: ["A long", "category label"],
          lineHeight: 13,
          color: "#123456",
          x: 0,
          y: 18,
          height: 32,
        },
      ],
    };
    const { container } = render(LegendHarness, { legend, theme });
    const tspans = container.querySelectorAll(".gg-legend-label tspan");
    expect(tspans).toHaveLength(2);
    expect(Array.from(tspans, (node) => node.textContent)).toEqual(["A long", "category label"]);
    expect(tspans.item(1)?.getAttribute("dy")).toBe("13");
  });

  it("preserves sentinel-gray paint on merged style keys", () => {
    const legend: SceneDiscreteLegend = {
      type: "discrete",
      scale: "color",
      aesthetics: ["color", "shape"],
      title: "Group",
      x: 0,
      y: 0,
      width: 120,
      height: 48,
      swatchSize: 10,
      entries: [
        {
          value: "gray",
          label: "Gray",
          color: "#999999",
          hasPaint: true,
          shape: "circle",
          y: 18,
        },
      ],
    };
    const { container } = render(LegendHarness, { legend, theme });
    expect(container.querySelector(".gg-legend-key circle")?.getAttribute("fill")).toBe("#999999");
  });

  it("uses the measured title band for large guide titles", () => {
    const legend: SceneDiscreteLegend = {
      type: "discrete",
      scale: "color",
      title: "Large title",
      titleSize: 32,
      titleHeight: 39,
      position: "right",
      direction: "vertical",
      x: 0,
      y: 0,
      width: 180,
      height: 70,
      swatchSize: 10,
      entries: [{ value: "a", label: "A", color: "#123456", y: 39 }],
    };
    const { container } = render(LegendHarness, { legend, theme });
    expect(container.querySelector(".gg-legend-title")?.getAttribute("y")).toBe("32");
    expect(container.querySelector(".gg-legend-swatch")?.getAttribute("y")).toBe("46");
  });

  it("honors explicit side-title coordinates without reserving a top band", () => {
    const legend: SceneDiscreteLegend = {
      type: "discrete",
      scale: "color",
      title: "Group",
      titleX: 4,
      titleY: 16,
      titleHeight: 0,
      position: "right",
      direction: "vertical",
      x: 0,
      y: 0,
      width: 180,
      height: 90,
      swatchSize: 10,
      entries: [{ value: "a", label: "A", color: "#123456", x: 40, y: 4, height: 24 }],
    };
    const { container } = render(LegendHarness, { legend, theme });
    const title = container.querySelector(".gg-legend-title");
    expect(title?.getAttribute("x")).toBe("4");
    expect(title?.getAttribute("y")).toBe("16");
    // The title is beside the rows: the key keeps its measured x/y, not a top band.
    expect(container.querySelector(".gg-legend-swatch")?.getAttribute("x")).toBe("44");
    expect(container.querySelector(".gg-legend-swatch")?.getAttribute("y")).toBe("11");
    expect(container.querySelector(".gg-legend-label")?.getAttribute("x")).toBe("60");
  });

  it("honors an explicit right-title x past the row content", () => {
    const legend: SceneDiscreteLegend = {
      type: "discrete",
      scale: "color",
      title: "Group",
      titleX: 132,
      titleY: 16,
      titleHeight: 0,
      position: "right",
      direction: "vertical",
      x: 0,
      y: 0,
      width: 180,
      height: 90,
      swatchSize: 10,
      entries: [{ value: "a", label: "A", color: "#123456", y: 4, height: 24 }],
    };
    const { container } = render(LegendHarness, { legend, theme });
    expect(container.querySelector(".gg-legend-title")?.getAttribute("x")).toBe("132");
    expect(container.querySelector(".gg-legend-title")?.getAttribute("y")).toBe("16");
  });

  it("displays the shortened title and keeps the full title accessible", () => {
    const legend: SceneDiscreteLegend = {
      type: "discrete",
      scale: "color",
      title: "Monthly revenue by region and channel",
      titleLabel: "Monthly revenue…",
      titleX: 92,
      titleY: 16,
      titleHeight: 0,
      position: "right",
      direction: "vertical",
      x: 0,
      y: 0,
      width: 180,
      height: 90,
      swatchSize: 10,
      entries: [{ value: "a", label: "A", color: "#123456", x: 40, y: 4, height: 24 }],
    };
    const { container } = render(LegendHarness, { legend, theme });
    const title = container.querySelector(".gg-legend-title");
    expect(title?.firstChild?.textContent).toBe("Monthly revenue…");
    expect(title?.querySelector("title")?.textContent).toBe(
      "Monthly revenue by region and channel",
    );
    expect(title?.getAttribute("x")).toBe("92");
    expect(container.querySelector(".gg-legend-swatch")?.getAttribute("x")).toBe("44");
  });

  it("exposes a truncated colorstep entry's complete semantic label", () => {
    const legend: SceneStepsLegend = {
      type: "steps",
      scale: "color",
      title: "",
      position: "bottom",
      direction: "horizontal",
      x: 0,
      y: 0,
      width: 120,
      height: 40,
      entries: [
        {
          label: "abbreviated…",
          fullLabel: "complete interval label",
          color: "#123456",
          y: 0,
        },
      ],
      stepWidth: 80,
      stepHeight: 12,
    };
    const { container } = render(LegendHarness, { legend, theme });
    expect(container.querySelector(".gg-legend-label title")?.textContent).toBe(
      "complete interval label",
    );
  });

  it("renders horizontal ramp bars and endpoint labels from the measured inset", () => {
    const legend: SceneRampLegend = {
      type: "ramp",
      scale: "color",
      title: "",
      position: "bottom",
      direction: "horizontal",
      x: 0,
      y: 0,
      width: 180,
      height: 48,
      stops: [
        [0, "#000000"],
        [1, "#ffffff"],
      ],
      ticks: [
        { pos: 0, label: "minimum" },
        { pos: 120, label: "maximum" },
      ],
      rampX: 24,
      rampWidth: 120,
      rampHeight: 12,
    };
    const { container } = render(LegendHarness, { legend, theme });
    expect(container.querySelector(".gg-legend-ramp")?.getAttribute("x")).toBe("24");
    expect(container.querySelector(".gg-legend-tick")?.getAttribute("x1")).toBe("24");
    expect(container.querySelector(".gg-legend-label")?.getAttribute("x")).toBe("24");
  });

  it("renders sized circle keys for a continuous size legend without a gradient ramp", () => {
    const legend: SceneDiscreteLegend = {
      type: "discrete",
      scale: "size",
      interactive: false,
      title: "Volume",
      position: "right",
      direction: "vertical",
      x: 0,
      y: 0,
      width: 90,
      height: 110,
      swatchSize: 18,
      entries: [
        {
          value: 20,
          label: "20",
          color: "#999999",
          size: 3.5,
          y: 18,
          height: 24,
        },
        {
          value: 60,
          label: "60",
          color: "#999999",
          size: 6.5,
          y: 42,
          height: 24,
        },
        {
          value: 100,
          label: "100",
          color: "#999999",
          size: 9,
          y: 66,
          height: 24,
        },
      ],
    };
    const { container } = render(LegendHarness, { legend, theme });
    const circles = Array.from(container.querySelectorAll(".gg-legend-key circle"));
    expect(circles).toHaveLength(3);
    expect(circles.map((circle) => Number(circle.getAttribute("r")))).toEqual([3.5, 6.5, 9]);
    expect(container.querySelector("linearGradient")).toBeNull();
    expect(container.querySelector(".gg-legend-ramp")).toBeNull();
  });

  it("renders a composite line+point legend key when an entry carries both linetype and shape", () => {
    const legend: SceneDiscreteLegend = {
      type: "discrete",
      scale: "color",
      aesthetics: ["color", "shape"],
      title: "Cohort",
      position: "right",
      direction: "vertical",
      x: 0,
      y: 0,
      width: 120,
      height: 60,
      swatchSize: 10,
      entries: [
        {
          value: "a",
          label: "Control",
          color: "#1f77b4",
          hasPaint: true,
          shape: "circle",
          linetype: "dashed",
          y: 18,
        },
      ],
    };
    const { container } = render(LegendHarness, { legend, theme });
    const keyGroup = container.querySelector("g.gg-legend-key");
    expect(keyGroup).not.toBeNull();
    const line = keyGroup?.querySelector("line");
    const circle = keyGroup?.querySelector("circle.gg-shape-circle");
    expect(line?.getAttribute("stroke")).toBe("#1f77b4");
    expect(line?.getAttribute("stroke-dasharray")).toBe("6 4");
    expect(circle?.getAttribute("fill")).toBe("#1f77b4");
    expect(Number(circle?.getAttribute("r"))).toBe(3);
  });
});
