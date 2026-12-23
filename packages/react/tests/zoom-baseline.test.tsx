import { act } from "react";
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import type { RenderModel } from "@ggts-sh/core";
import type { SpecInput } from "@ggts-sh/spec";

import { createPlotInteraction, GGPlot } from "../src/index.js";

const scope = { keys: "plot", x: "x", y: "y" };

function countedSpec(size: number) {
  const work = { reads: 0 };
  const values = Array.from({ length: size }, (_, x) => ({
    x,
    get y() {
      work.reads++;
      return x;
    },
  }));
  const spec: SpecInput = {
    data: { values },
    aes: { x: { field: "x" }, y: { field: "y" } },
    layers: [{ geom: "point" }],
  };
  return { spec, work };
}

it("runs the unzoomed plot one time for all zoom steps on the same data", () => {
  const { spec, work } = countedSpec(20);
  const interaction = createPlotInteraction();
  let model: RenderModel | undefined;
  const chart = (shown: SpecInput) => (
    <GGPlot
      spec={shown}
      width={480}
      height={320}
      zoom
      interaction={interaction}
      interactionScope={scope}
      onrender={(next) => {
        model = next;
      }}
    />
  );
  const readsOfZoom = (x: [number, number]) => {
    work.reads = 0;
    act(() => {
      interaction.setZoom({ x }, { scope });
    });
    return work.reads;
  };
  const view = render(chart(spec));
  const natural = model!.domains.effective;

  // Both steps show 11 rows.
  const first = readsOfZoom([0, 10]);
  const later = readsOfZoom([5, 15]);
  expect(model!.scales.x).toMatchObject({ domain: [5, 15] });
  expect(model!.domains.baseline).toEqual(natural);
  // The unzoomed run reads each of the 20 rows one time.
  expect(first - later).toBe(20);

  // New data during a zoom has a new unzoomed domain.
  view.rerender(chart(countedSpec(40).spec));
  expect(model!.scales.x).toMatchObject({ domain: [5, 15] });
  expect(model!.domains.baseline).not.toEqual(natural);
});
