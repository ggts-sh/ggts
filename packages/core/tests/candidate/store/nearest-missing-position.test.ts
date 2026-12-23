import { describe, expect, it } from "bun:test";

import type { CandidateInspectMode } from "../../../src/candidate-store.ts";
import { buildCandidateStore } from "../../../src/candidate-store.ts";
import { scene } from "../fixtures.ts";

/** Two filled circles that overlap. Some vertices have no x or no y. */
function circles(vertices: number) {
  const positions = new Float32Array(vertices * 4);
  for (let i = 0; i < vertices * 2; i++) {
    const angle = (i % vertices) * ((2 * Math.PI) / vertices);
    positions[i * 2] = i % 5 === 0 ? NaN : (i < vertices ? 80 : 110) + 40 * Math.cos(angle);
    positions[i * 2 + 1] = i % 7 === 0 ? NaN : 60 + 40 * Math.sin(angle);
  }
  const plot = scene();
  plot.batches = [
    {
      kind: "paths",
      layerIndex: 0,
      panelIndex: 0,
      positions,
      rowIndex: Uint32Array.from({ length: vertices * 2 }, (_, index) => index),
      pathOffsets: new Uint32Array([0, vertices, vertices * 2]),
      strokes: [null, null],
      fills: ["#000", "#000"],
      linewidth: 1,
      alpha: 1,
      curve: "linear",
    },
  ];
  return { plot, positions };
}

describe("nearest with vertices that have no position", () => {
  // A small shape is scanned; a large one is searched in sorted order.
  for (const vertices of [12, 200]) {
    for (const mode of ["x", "y", "xy"] as const satisfies readonly CandidateInspectMode[]) {
      it(`${mode} finds the nearest vertex that has one (${vertices} vertices)`, () => {
        const { plot, positions } = circles(vertices);
        const store = buildCandidateStore(plot, { datum: () => ({ xValue: 1, yValue: 1 }) });
        for (let x = 5; x < 200; x += 13) {
          for (let y = 5; y < 120; y += 11) {
            let nearest = Infinity;
            for (let i = 0; i < positions.length; i += 2) {
              const dx = Math.abs(positions[i]! - x);
              const dy = Math.abs(positions[i + 1]! - y);
              if (Number.isNaN(dx + dy)) continue;
              nearest = Math.min(
                nearest,
                mode === "x" ? dx : mode === "y" ? dy : Math.hypot(dx, dy),
              );
            }
            const hit = store.nearest(x, y, { mode, maxDistance: 24 });
            expect(hit?.distance ?? null).toEqual(nearest <= 24 ? nearest : null);
          }
        }
      });
    }
  }
});
