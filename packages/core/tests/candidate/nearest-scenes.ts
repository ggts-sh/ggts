/** Scenes with one kind of mark each, for the tests of the nearest search. */
import type { GeometryBatch, Scene } from "../../src/scene.ts";
import { scene } from "./fixtures.ts";

const WIDTH = 200;
const HEIGHT = 120;

export function seeded(seed: number) {
  let state = seed;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

export function points(count: number, seed: number, panelIndex = 0, layerIndex = 0): GeometryBatch {
  const next = seeded(seed);
  const positions = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    positions[i * 2] = next() * WIDTH;
    positions[i * 2 + 1] = next() * HEIGHT;
  }
  return {
    kind: "points",
    layerIndex,
    panelIndex,
    positions,
    rowIndex: Uint32Array.from({ length: count }, (_, i) => i),
    size: 3,
    alpha: 1,
    shape: "circle",
    fill: null,
  };
}

/** One stroked path with x increasing across the panel. Auto mode x. */
export function line(count: number, seed: number, layerIndex = 0): GeometryBatch {
  const next = seeded(seed);
  const positions = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    positions[i * 2] = (i / count) * WIDTH;
    positions[i * 2 + 1] = 40 + next() * 40;
  }
  return {
    kind: "paths",
    layerIndex,
    panelIndex: 0,
    positions,
    rowIndex: Uint32Array.from({ length: count }, (_, i) => i),
    pathOffsets: new Uint32Array([0, count]),
    strokes: [null],
    linewidth: 2,
    alpha: 1,
    curve: "linear",
  };
}

export function rects(count: number, seed: number): GeometryBatch {
  const next = seeded(seed);
  const values = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    values[i * 4] = next() * WIDTH;
    values[i * 4 + 1] = next() * HEIGHT;
    values[i * 4 + 2] = 1 + next() * 2;
    values[i * 4 + 3] = 1 + next() * 2;
  }
  return {
    kind: "rects",
    layerIndex: 0,
    panelIndex: 0,
    rects: values,
    rowIndex: Uint32Array.from({ length: count }, (_, i) => i),
    fill: null,
    alpha: 1,
  };
}

/** Short segments: half tall (auto mode x), half wide (auto mode y). */
export function segments(count: number, seed: number): GeometryBatch {
  const next = seeded(seed);
  const values = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const x = next() * WIDTH;
    const y = next() * HEIGHT;
    values[i * 4] = x;
    values[i * 4 + 1] = y;
    values[i * 4 + 2] = x + (i % 2 === 0 ? 0.5 : 4);
    values[i * 4 + 3] = y + (i % 2 === 0 ? 4 : 0.5);
  }
  return {
    kind: "segments",
    layerIndex: 0,
    panelIndex: 0,
    segments: values,
    rowIndex: Uint32Array.from({ length: count }, (_, i) => i),
    stroke: null,
    linewidth: 1,
    alpha: 1,
  };
}

/** One closed band: upper edge left to right, lower edge right to left. */
export function filledBand(count: number, layerIndex = 0): GeometryBatch {
  const half = Math.floor(count / 2);
  const positions = new Float32Array(half * 4);
  for (let i = 0; i < half; i++) {
    positions[i * 2] = (i / half) * WIDTH;
    positions[i * 2 + 1] = 30;
    positions[(half * 2 - 1 - i) * 2] = (i / half) * WIDTH;
    positions[(half * 2 - 1 - i) * 2 + 1] = 90;
  }
  return {
    kind: "paths",
    layerIndex,
    panelIndex: 0,
    positions,
    rowIndex: Uint32Array.from({ length: half * 2 }, (_, i) => i),
    pathOffsets: new Uint32Array([0, half * 2]),
    fills: [null],
    strokes: [null],
    linewidth: 1,
    alpha: 1,
    curve: "linear",
  };
}

/** A band whose edges move up and down, so no two vertices share a y value. */
export function wavyBand(count: number, seed: number): GeometryBatch {
  const next = seeded(seed);
  const batch = filledBand(count);
  if (batch.kind !== "paths") throw new Error("expected paths");
  batch.positions = batch.positions.map((value, i) => (i % 2 === 0 ? value : value + next() * 40));
  return batch;
}

/** Long segments between random points: each bounding box covers much of the panel. */
export function edges(count: number, seed: number): GeometryBatch {
  const batch = segments(count, seed);
  const next = seeded(seed + 1);
  if (batch.kind !== "segments") throw new Error("expected segments");
  batch.segments = batch.segments.map((_, i) => next() * (i % 2 === 0 ? WIDTH : HEIGHT));
  return batch;
}

/** Small filled squares, such as the shapes of a map. */
export function shapes(count: number, seed: number): GeometryBatch {
  const next = seeded(seed);
  const positions = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) {
    const x = next() * WIDTH;
    const y = next() * HEIGHT;
    positions.set([x, y, x + 2, y, x + 2, y + 2, x, y + 2], i * 8);
  }
  const batch = filledBand(count * 4);
  if (batch.kind !== "paths") throw new Error("expected paths");
  batch.positions = positions;
  batch.pathOffsets = Uint32Array.from({ length: count + 1 }, (_, i) => i * 4);
  batch.fills = Array.from({ length: count }, () => null);
  batch.strokes = batch.fills;
  return batch;
}

export function plot(batches: readonly GeometryBatch[], panels = 1): Scene {
  const result = scene();
  result.batches = [...batches];
  result.panels = Array.from({ length: panels }, (_, index) => ({
    ...result.panels[0]!,
    id: `panel:${index}`,
  }));
  return result;
}
