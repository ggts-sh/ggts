import { describe, expect, it } from "bun:test";

import { createPaintLedger, isPlotReady } from "../../src/dom/index.js";

describe("isPlotReady", () => {
  const readyBase = {
    hasModel: true,
    widthMode: "fixed" as const,
    containerHasPositiveWidth: false,
    hasCanvas: false,
    paintComplete: false,
  };

  it("is false without a model", () => {
    expect(isPlotReady({ ...readyBase, hasModel: false })).toBe(false);
  });

  it("requires positive container width only in container mode", () => {
    expect(
      isPlotReady({ ...readyBase, widthMode: "container", containerHasPositiveWidth: false }),
    ).toBe(false);
    expect(
      isPlotReady({ ...readyBase, widthMode: "container", containerHasPositiveWidth: true }),
    ).toBe(true);
    expect(
      isPlotReady({ ...readyBase, widthMode: "fixed", containerHasPositiveWidth: false }),
    ).toBe(true);
  });

  it("gates canvas plots on paintComplete", () => {
    expect(isPlotReady({ ...readyBase, hasCanvas: true, paintComplete: false })).toBe(false);
    expect(isPlotReady({ ...readyBase, hasCanvas: true, paintComplete: true })).toBe(true);
    expect(isPlotReady({ ...readyBase, hasCanvas: false, paintComplete: false })).toBe(true);
  });
});

describe("createPaintLedger", () => {
  it("tracks distinct stratum keys per run and resets on runId change", () => {
    const ledger = createPaintLedger();
    expect(ledger.isComplete(1, 2)).toBe(false);
    ledger.notify(1, "canvas:0");
    ledger.notify(1, "canvas:0");
    expect(ledger.paintedCount).toBe(1);
    expect(ledger.paintedRunId).toBe(1);
    expect(ledger.isComplete(1, 2)).toBe(false);
    ledger.notify(1, "canvas:1");
    expect(ledger.isComplete(1, 2)).toBe(true);

    ledger.notify(2, "canvas:0");
    expect(ledger.paintedRunId).toBe(2);
    expect(ledger.paintedCount).toBe(1);
    expect(ledger.isComplete(1, 2)).toBe(false);
    expect(ledger.isComplete(2, 2)).toBe(false);
    ledger.notify(2, "canvas:1");
    expect(ledger.isComplete(2, 2)).toBe(true);
  });

  it("treats canvasCount 0 as complete only when runId matches", () => {
    const empty = createPaintLedger();
    expect(empty.isComplete(-1, 0)).toBe(true);
    expect(empty.isComplete(1, 0)).toBe(false);
  });
});
