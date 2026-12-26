import { describe, expect, it } from "bun:test";
import { fromPartial } from "@total-typescript/shoehorn";

import { observeContainerWidth } from "../../src/dom/index.js";

function installResizeObserverMock() {
  const origRO = globalThis.ResizeObserver;
  const origRAF = globalThis.requestAnimationFrame;
  const origCAF = globalThis.cancelAnimationFrame;

  let roCallback: ResizeObserverCallback | null = null;
  let disconnected = false;
  let nextFrameId = 1;
  const pendingFrames = new Map<number, FrameRequestCallback>();
  const cancelled: number[] = [];

  globalThis.ResizeObserver = class {
    constructor(cb: ResizeObserverCallback) {
      roCallback = cb;
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {
      disconnected = true;
    }
  };
  globalThis.requestAnimationFrame = (cb) => {
    const id = nextFrameId++;
    pendingFrames.set(id, cb);
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => {
    cancelled.push(id);
    pendingFrames.delete(id);
  };

  return {
    fire(width: number) {
      roCallback!(
        [fromPartial<ResizeObserverEntry>({ contentRect: { width } })],
        fromPartial<ResizeObserver>({}),
      );
    },
    flush() {
      for (const cb of pendingFrames.values()) cb(0);
      pendingFrames.clear();
    },
    cancelled,
    get disconnected() {
      return disconnected;
    },
    restore() {
      globalThis.ResizeObserver = origRO;
      globalThis.requestAnimationFrame = origRAF;
      globalThis.cancelAnimationFrame = origCAF;
    },
  };
}

describe("observeContainerWidth", () => {
  it("rounds, debounces with rAF, retains last positive width on zero, and cleans up", () => {
    const mock = installResizeObserverMock();
    try {
      const calls: Array<[number, boolean]> = [];
      const element = fromPartial<Element>({
        getBoundingClientRect: () => ({ width: 412.6 }),
      });
      const stop = observeContainerWidth(element, (width, positive) => {
        calls.push([width, positive]);
      });

      expect(calls).toEqual([[413, true]]);

      mock.fire(380.2);
      mock.fire(320.7);
      expect(mock.cancelled).toContain(1);
      expect(calls).toEqual([[413, true]]);

      mock.flush();
      expect(calls).toEqual([
        [413, true],
        [321, true],
      ]);

      // Collapse to zero retains last positive width (321) while reporting positive=false.
      mock.fire(0);
      mock.flush();
      expect(calls).toEqual([
        [413, true],
        [321, true],
        [321, false],
      ]);

      mock.fire(500);
      stop();
      expect(mock.disconnected).toBe(true);
      expect(mock.cancelled.length).toBeGreaterThanOrEqual(2);
    } finally {
      mock.restore();
    }
  });

  it("delivers initial zero width with positive=false", () => {
    const mock = installResizeObserverMock();
    try {
      const calls: Array<[number, boolean]> = [];
      const element = fromPartial<Element>({
        getBoundingClientRect: () => ({ width: 0 }),
      });
      const stop = observeContainerWidth(element, (width, positive) => {
        calls.push([width, positive]);
      });
      expect(calls).toEqual([[0, false]]);
      stop();
    } finally {
      mock.restore();
    }
  });
});
