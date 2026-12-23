import { flushSync } from "svelte";
import { expect, it } from "vitest";
import type { PortableSpec } from "@ggts-sh/spec";

import "../../src/lib/host-init.js";
import { applyZoomToSpec } from "@ggts-sh/core/interaction";

import { createPlotRuntime } from "../../src/lib/runtime/runtime.svelte.js";
import { withFlushedEffectRoot } from "../helpers/effect-root.svelte.js";
import { createReactiveRuntimeDeps } from "../helpers/runtime-deps.svelte.js";

const plot = (values: { x: number; y: number }[]): PortableSpec => ({
  edition: 2026,
  data: { values },
  layers: [{ geom: "point", aes: { x: { field: "x" }, y: { field: "y" } } }],
});

it("runs the unzoomed plot one time for all zoom steps and sizes on the same data", () => {
  let reads = 0;
  const rows = Array.from({ length: 20 }, (_, x) => ({
    x,
    get y() {
      reads++;
      return x;
    },
  }));
  const unzoomed = plot(rows);
  const { value, destroy } = withFlushedEffectRoot(() => {
    const deps = createReactiveRuntimeDeps({ assembled: unzoomed, effectiveSpec: unzoomed });
    return { deps, runtime: createPlotRuntime(deps) };
  });
  const { deps, runtime } = value;
  const readsOfWidth = (width: number) => {
    reads = 0;
    deps.setWidth(width);
    flushSync();
    expect(runtime.model!.scene.width).toBe(width);
    return reads;
  };
  expect(readsOfWidth(300)).toBe(0);
  const readsOfZoom = (domain: [number, number]) => {
    reads = 0;
    deps.setZoomDomains({ x: domain });
    deps.setEffectiveSpec(applyZoomToSpec(deps.assembled()!, { x: domain }));
    flushSync();
    expect(runtime.model!.scales.x).toMatchObject({ domain });
    return reads;
  };
  const natural = runtime.model!.domains.effective;

  // Both steps show 11 rows. The unzoomed run reads each of the 20 rows one time.
  const first = readsOfZoom([0, 10]);
  expect(first - readsOfZoom([5, 15])).toBe(20);
  expect(runtime.model!.domains.baseline).toEqual(natural);
  expect(readsOfWidth(400)).toBe(0);

  destroy();
});

it("trains the unzoomed domain again when a row changes in place during a zoom", () => {
  const { value, destroy } = withFlushedEffectRoot(() => {
    const spec = plot([1, 2, 3].map((x) => ({ x, y: x })));
    const deps = createReactiveRuntimeDeps({ assembled: spec, effectiveSpec: spec });
    return { deps, runtime: createPlotRuntime(deps) };
  });
  const { deps, runtime } = value;
  const zoomTo = (domain: [number, number]) => {
    deps.setZoomDomains({ x: domain });
    deps.setEffectiveSpec(applyZoomToSpec(deps.assembled()!, { x: domain }));
    flushSync();
  };
  zoomTo([0, 2]);
  zoomTo([0, 1.5]);
  const before = runtime.model!.domains.baseline;
  // This row is outside the zoom.
  const { data } = deps.assembled()!;
  (data as { values: { x: number; y: number }[] }).values[2].y = 100;
  flushSync();
  expect(runtime.model!.domains.baseline.y).not.toEqual(before.y);
  destroy();
});
