/** A parent that signals equal rows again does not build the chart again. */
import "../setup-register-all.js";
import { fromAny } from "@total-typescript/shoehorn";
import { tick } from "svelte";
import { expect, it } from "vitest";

import type { PortableSpec } from "@ggts-sh/spec";

import GGPlot from "../../src/lib/GGPlot.svelte";
import SharedRowsPlot from "../fixtures/SharedRowsPlot.svelte";
import { render } from "../helpers/render.js";

const rowsOf = (n = 4) =>
  Array.from({ length: n }, (_, i) => ({ x: i, y: (i * 7) % 5, day: new Date(2024, 0, i + 1) }));

async function mount(rows: ReturnType<typeof rowsOf>) {
  const builds: PortableSpec[] = [];
  const onrender = (_model: unknown, spec: PortableSpec): void => {
    builds.push(spec);
  };
  const { component } = render(SharedRowsPlot, { props: { rows, onrender } });
  const plot = fromAny<{ change(next: Record<string, unknown>): void }>(component);
  await tick();
  return {
    builds,
    change: async (next: Record<string, unknown> = {}) => {
      plot.change(next);
      await tick();
      return builds.length;
    },
  };
}

it("keeps the chart when the rows are equal", async () => {
  const { change } = await mount(rowsOf());
  expect(await change({ hovered: 1 })).toBe(1);
  expect(await change({ rows: rowsOf() })).toBe(1);
  expect(await change({ lineRows: rowsOf() })).toBe(1);
  expect(await change({ lineRows: rowsOf(3) })).toBe(2);
  expect(await change({ lineRows: rowsOf(3) })).toBe(2);
});

it("draws each change of the rows in place", async () => {
  const rows = rowsOf();
  const { builds, change } = await mount(rows);
  rows[3].y = 9;
  expect(await change()).toBe(2);
  expect(builds[1].data).toMatchObject({ values: [{}, {}, {}, { y: 9 }] });
  rows[1].day.setFullYear(2030);
  expect(await change()).toBe(3);
  rows.push({ x: 4, y: 4, day: new Date(2024, 0, 5) });
  expect(await change()).toBe(4);
});

it("keeps the chart for an equal `layers` prop and draws a change in place", async () => {
  const builds: PortableSpec[] = [];
  const onrender = (_model: unknown, spec: PortableSpec): void => {
    builds.push(spec);
  };
  const layersOf = (size: number) => [{ geom: "point" as const, params: { size } }];
  const props = { data: rowsOf(), aes: { x: "x", y: "y" }, width: 320, height: 240, onrender };
  const { rerender } = render(GGPlot, { props: { ...props, layers: layersOf(3) } });
  await tick();
  const layers = layersOf(3);
  await rerender({ layers });
  expect(builds).toHaveLength(1);

  layers[0].params.size = 6;
  await rerender({ layers: [...layers] });
  expect(builds).toHaveLength(2);
  expect(builds[1].layers[0].params).toMatchObject({ size: 6 });
});
