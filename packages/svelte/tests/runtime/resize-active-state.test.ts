import { flushSync } from "svelte";
import { writable } from "svelte/store";
import { expect, it, vi } from "vitest";
import type { SpecInput } from "@ggts-sh/spec";

import "../../src/lib/host-init.js";
import { createPlotInteraction } from "../../src/lib/index.js";
import SizedPlot from "../fixtures/SizedPlot.svelte";
import { render } from "../helpers/render.js";

const scope = { keys: "rows", x: "x", y: "y" };
const rowsOf = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `row ${i}`,
    x: i,
    y: (i * 7) % count,
    g: `g${i % 3}`,
    p: `p${i % 2}`,
  }));
const x = { field: "x" };
const y = { field: "y" };
const color = { field: "g" };

const charts: Record<string, Omit<SpecInput, "data">> = {
  points: { aes: { x, y, color }, layers: [{ geom: "point" }] },
  facets: { aes: { x, y, color }, facet: { wrap: "p" }, layers: [{ geom: "point" }] },
  lines: { aes: { x, y, color }, layers: [{ geom: "line" }, { geom: "point" }] },
  "polar lines": { aes: { x, y, color }, coord: { type: "radial" }, layers: [{ geom: "line" }] },
  bars: { aes: { x: color, y, fill: color }, layers: [{ geom: "col" }] },
  labels: {
    aes: { x, y, color, label: { field: "id" } },
    layers: [{ geom: "text", params: { checkOverlap: true } }],
  },
  histogram: { aes: { x, fill: color }, layers: [{ geom: "histogram", params: { bins: 5 } }] },
};

function show(spec: SpecInput, startWidth: number) {
  const width = writable(startWidth);
  const interaction = createPlotInteraction();
  interaction.setSelection(["row 4", "row 14"], { scope });
  interaction.setEmphasis(
    rowsOf(30).flatMap(({ id, g }) => (g === "g1" ? [id] : [])),
    { scope },
  );
  interaction.setInterval(
    {
      panelId: "panel:all",
      preset: "independent",
      domains: { x: { kind: "linear", domain: [5, 9] } },
      keys: ["row 7"],
    },
    { scope },
  );
  const view = render(SizedPlot, {
    spec,
    key: "id",
    width,
    height: 320,
    inspect: true,
    legendFocus: true,
    interaction,
    interactionScope: scope,
  });
  flushSync();
  const resize = (next: number) => {
    width.set(next);
    flushSync();
  };
  return { ...view, interaction, resize };
}
const frame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
/** The drawing without the ids, which are new for each chart, and with sorted attributes. */
const drawing = (container: HTMLElement) =>
  container.innerHTML
    .replaceAll(/(?: [\w:-]+="[^"]*")+/g, (list) => {
      const attributes = list.split(/ (?=[\w:-]+=")/);
      attributes.sort();
      return attributes.join(" ");
    })
    .replaceAll(/<!--.*?-->/g, "")
    .replaceAll(/gg-[a-z]?\d+[\w-]*|c\d+-\w+|[cs]\d+/g, "ID");

for (const [name, chart] of Object.entries(charts))
  it(`shows the same state after a new size as a new chart of that size: ${name}`, async () => {
    const spec: SpecInput = { ...chart, data: { values: rowsOf(30) } };
    const resized = show(spec, 180);
    await frame();
    const narrow = drawing(resized.container);
    resized.resize(520);
    const fresh = show(spec, 520);
    await frame();
    await frame();
    expect(drawing(resized.container)).toBe(drawing(fresh.container));
    expect(drawing(resized.container)).not.toBe(narrow);
    expect(resized.container.innerHTML).toMatch(/opacity|gg-selected-ring/);
  });

it("reads the row keys of the marks one time for all sizes and for a cleared emphasis", async () => {
  const count = 600;
  const view = show(
    { data: { values: rowsOf(count) }, aes: { x, y }, layers: [{ geom: "point" }] },
    400,
  );
  await frame();
  const get = vi.spyOn(Map.prototype, "get");
  try {
    view.resize(500);
    await frame();
    view.interaction.clearSelection({ scope });
    view.interaction.clearEmphasis({ scope });
    flushSync();
    view.interaction.setSelection(["row 8"], { scope });
    flushSync();
    expect(get.mock.calls.length).toBeLessThan(count);
  } finally {
    get.mockRestore();
  }
  // The selected row and the row of the stored interval.
  await expect.poll(() => view.container.querySelectorAll(".gg-selected-ring").length).toBe(2);
});
