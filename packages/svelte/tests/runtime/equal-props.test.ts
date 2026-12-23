/** A parent that makes equal props again does not build the chart again. */
import "../setup-register-all.js";
import { fromAny } from "@total-typescript/shoehorn";
import { tick } from "svelte";
import { describe, expect, it } from "vitest";

import type { PortableSpec } from "@ggts-sh/spec";

import SharedViewPlot from "../fixtures/SharedViewPlot.svelte";
import { render } from "../helpers/render.js";

const rows = () => [
  { x: 1, a: 1, b: 8, g: "p", h: "one" },
  { x: 2, a: 3, b: 4, g: "q", h: "one" },
  { x: 3, a: 2, b: 6, g: "p", h: "two" },
];

function mount() {
  const data = rows();
  const builds: PortableSpec[] = [];
  const onrender = (_model: unknown, spec: PortableSpec): void => {
    builds.push(spec);
  };
  const { component, rerender } = render(SharedViewPlot, { props: { data, onrender } });
  const plot = fromAny<{ change(next: Record<string, unknown>): void }>(component);
  return {
    builds,
    data,
    rerender,
    change: async (next: Record<string, unknown>) => {
      plot.change(next);
      await tick();
    },
  };
}

describe("props that the parent makes again", () => {
  it("builds the chart only when the content changes", async () => {
    const { builds, change } = mount();
    await tick();
    expect(builds).toHaveLength(1);

    for (let hovered = 1; hovered <= 5; hovered++) await change({ hovered, point: { color: "g" } });
    expect(builds).toHaveLength(1);

    await change({ y: "b" });
    expect(builds).toHaveLength(2);
    expect(builds[1].layers[0].aes?.y).toEqual({ field: "b" });
    await change({ size: 5 });
    expect(builds[2].layers[0].params).toMatchObject({ size: 5 });
    await change({ title: "New" });
    expect(builds[3].labs?.title).toBe("New");
    await change({ min: -1 });
    expect(builds[4].scales?.x?.domain).toEqual([-1, 4]);
    expect(builds).toHaveLength(5);
  });

  it("draws rows that the parent added in place", async () => {
    const { builds, data, rerender } = mount();
    await tick();
    data.push({ x: 4, a: 4, b: 4, g: "p", h: "two" });
    await rerender({ data });
    expect(builds.at(-1)?.data).toMatchObject({ values: { length: 4 } });
  });

  it("sees a mapping that the parent changed in place and then copied", async () => {
    const { builds, change } = mount();
    const point = { color: "h" };
    await change({ point });

    point.color = "g";
    await change({ point: { ...point } });
    expect(builds.at(-1)?.layers[0].aes?.color).toEqual({ field: "g" });
  });
});
