import { describe, expect, it } from "vitest";
import { withGrammarAsSpec } from "../helpers/ggplot-input.js";

import { encodeKey } from "@ggts-sh/spec/internal";
import { type RenderModel } from "@ggts-sh/core";
import GGPlot from "../../src/lib/GGPlot.svelte";
import "../../src/lib/host-init.js";
import { createPlotInteraction } from "../../src/lib/interaction/controller.svelte.js";
import { render } from "../helpers/render.js";
import { until } from "../helpers/until.js";
import { rows, size, requireModel } from "./interaction-harness.js";

describe("facets + flip through the component", () => {
  it("renders one clipped panel group per facet value with strips", () => {
    const data = rows.map((r, i) => ({ ...r, g: i < 2 ? "p1" : "p2" }));
    const { container } = render(
      GGPlot,
      withGrammarAsSpec({
        data,
        aes: { x: "x", y: "y" },
        layers: [{ geom: "point" }],
        facet: { wrap: "g" },
        ...size,
      }),
    );
    expect(container.querySelectorAll(".gg-panel")).toHaveLength(2);
    expect(container.querySelectorAll("clipPath")).toHaveLength(2);
    const strips = [...container.querySelectorAll(".gg-strip text")].map((t) => t.textContent);
    expect(strips).toEqual(["p1", "p2"]);
    // Fixed scales: y axis on the left panel only.
    expect(container.querySelectorAll(".gg-axis-y")).toHaveLength(1);
    expect(container.querySelectorAll(".gg-axis-x")).toHaveLength(2);
  });

  it("coord flip renders horizontal bars", () => {
    const { container } = render(
      GGPlot,
      withGrammarAsSpec({
        data: [
          { cat: "one", v: 4 },
          { cat: "two", v: 8 },
        ],
        aes: { x: "cat", y: "v" },
        layers: [{ geom: "col" }],
        coord: "flip",
        ...size,
      }),
    );
    const rects = [...container.querySelectorAll(".gg-rects rect")];
    expect(rects).toHaveLength(2);
    for (const rect of rects) {
      const w = Number(rect.getAttribute("width"));
      const h = Number(rect.getAttribute("height"));
      // Continuous axes now reserve the documented 5% display expansion,
      // so the semantic-zero baseline is inset rather than flush to x=0.
      expect(Number(rect.getAttribute("x"))).toBeGreaterThanOrEqual(0);
      expect(w).toBeGreaterThan(h); // horizontal bars
    }
  });

  it("projects controller cross-panel domains and preserves typed band identity", async () => {
    let model: RenderModel | null = null;
    const interaction = createPlotInteraction<string>();
    const interactionScope = {
      keys: "typed-category-id",
      intervals: "typed-category-facets",
    } as const;
    const { container } = render(
      GGPlot,
      withGrammarAsSpec({
        data: [
          { id: "number-north", facet: "north", category: 1, y: 1 },
          { id: "string-north", facet: "north", category: "1", y: 2 },
          { id: "number-south", facet: "south", category: 1, y: 3 },
          { id: "string-south", facet: "south", category: "1", y: 4 },
        ],
        aes: { x: "category", y: "y" },
        layers: [{ geom: "point" }],
        facet: { wrap: "facet" },
        key: "id",
        select: { type: "interval", preset: "cross-panel" },
        interaction,
        interactionScope,
        onrender: (next: RenderModel) => {
          model = next;
        },
        ...size,
      }),
    );
    await until(() => model !== null);
    const originPanel = requireModel(model).scene.panels[0];
    if (originPanel === undefined) throw new Error("expected origin panel");
    const origin = originPanel.id;

    interaction.setInterval(
      {
        panelId: origin,
        preset: "cross-panel",
        domains: { x: { kind: "band", values: [encodeKey(1)] } },
        keys: ["stale-origin-key"],
      },
      { scope: interactionScope },
    );
    await until(() => container.querySelectorAll(".gg-selected-ring").length === 2);

    expect(container.querySelectorAll(".gg-selected-ring")).toHaveLength(2);
    expect(container.querySelector(".gg-tool-rail")).toBeNull();
  });
});
