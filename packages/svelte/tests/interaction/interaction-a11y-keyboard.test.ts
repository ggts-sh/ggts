import { describe, expect, it } from "vitest";

import GGPlot from "../../src/lib/GGPlot.svelte";
import "../../src/lib/host-init.js";
import { render } from "../helpers/render.js";
import { until } from "../helpers/until.js";
import { rows, size } from "./interaction-harness.js";

describe("accessible keyboard instructions", () => {
  it("describes inspect, select-area, and zoom-area truthfully via controlled tool prop", async () => {
    const base = {
      data: rows,
      aes: { x: "x", y: "y" },
      layers: [{ geom: "point" as const }],
      key: "x",
      inspect: true,
      select: { type: "interval" as const },
      zoom: true,
      ...size,
    };
    const view = render(GGPlot, { ...base, tool: "inspect" });
    const { container } = view;
    const capture = container.querySelector<HTMLElement>(".gg-capture")!;
    const description = () => {
      const id = capture.getAttribute("aria-describedby")?.split(" ")[0];
      return id === undefined
        ? ""
        : (container.querySelector<HTMLElement>(`#${CSS.escape(id)}`)?.textContent ?? "");
    };
    expect(description()).toContain("Use Arrow keys to inspect data");
    expect(description()).toContain("Enter or Space to pin");

    await view.rerender({ ...base, tool: "select-area" });
    await until(() => description().includes("selection corner"));
    expect(description()).toContain("Enter or Space");
    expect(description()).toContain("Arrow keys");
    expect(description()).toContain("Shift");
    expect(description()).toContain("Escape to cancel");
    expect(description()).toContain("Delete to clear");

    await view.rerender({ ...base, tool: "zoom-area" });
    await until(() => description().includes("zoom corner"));
    expect(description()).toContain("Enter or Space");
    expect(description()).toContain("Arrow keys");
    expect(description()).toContain("Shift");
    expect(description()).toContain("Escape to cancel");
  });
});
