import { describe, expect, it } from "bun:test";
import { fromPartial } from "@total-typescript/shoehorn";

import { observeContainerWidth } from "../../src/dom/index.js";

describe("observeContainerWidth", () => {
  it("rounds, debounces with rAF, retains last positive width on zero, and cleans up", () => {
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

    try {
      const calls: Array<[number, boolean]> = [];
      const element = fromPartial<Element>({
        getBoundingClientRect: () => ({ width: 412.6 }),
      });
      const stop = observeContainerWidth(element, (width, positive) => {
        calls.push([width, positive]);
      });

      expect(calls).toEqual([[413, true]]);

      const fire = (width: number) => {
        roCallback!(
          [fromPartial<ResizeObserverEntry>({ contentRect: { width } })],
          fromPartial<ResizeObserver>({}),
        );
      };
      fire(380.2);
      fire(320.7);
      expect(cancelled).toContain(1);
      expect(calls).toEqual([[413, true]]);

      for (const cb of pendingFrames.values()) cb(0);
      pendingFrames.clear();
      expect(calls).toEqual([
        [413, true],
        [321, true],
      ]);

      // Collapse to zero retains last positive width (321) while reporting positive=false.
      fire(0);
      for (const cb of pendingFrames.values()) cb(0);
      pendingFrames.clear();
      expect(calls).toEqual([
        [413, true],
        [321, true],
        [321, false],
      ]);

      fire(500);
      stop();
      expect(disconnected).toBe(true);
      expect(cancelled.length).toBeGreaterThanOrEqual(2);
    } finally {
      globalThis.ResizeObserver = origRO;
      globalThis.requestAnimationFrame = origRAF;
      globalThis.cancelAnimationFrame = origCAF;
    }
  });
});
