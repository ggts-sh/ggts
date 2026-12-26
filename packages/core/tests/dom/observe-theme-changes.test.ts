import { describe, expect, it } from "bun:test";
import { fromPartial } from "@total-typescript/shoehorn";

import { observeThemeChanges } from "../../src/dom/index.js";

describe("observeThemeChanges", () => {
  it("observes documentElement class/data-theme/style and local container class/style", () => {
    const origMO = globalThis.MutationObserver;
    const observed: Array<{ target: unknown; options: MutationObserverInit | undefined }> = [];
    let disconnected = false;
    let trigger: (() => void) | null = null;

    globalThis.MutationObserver = class {
      constructor(cb: MutationCallback) {
        trigger = () => {
          cb([], this);
        };
      }
      observe(target: Node, options?: MutationObserverInit): void {
        observed.push({ target, options });
      }
      disconnect(): void {
        disconnected = true;
      }
      takeRecords(): MutationRecord[] {
        return [];
      }
    };

    try {
      const docEl = fromPartial<HTMLElement>({});
      const container = fromPartial<Element>({
        ownerDocument: { documentElement: docEl },
      });
      let changes = 0;
      const stop = observeThemeChanges(container, () => {
        changes += 1;
      });
      expect(observed).toEqual([
        {
          target: docEl,
          options: { attributes: true, attributeFilter: ["class", "data-theme", "style"] },
        },
        {
          target: container,
          options: { attributes: true, attributeFilter: ["class", "style"] },
        },
      ]);
      trigger!();
      expect(changes).toBe(1);
      stop();
      expect(disconnected).toBe(true);
    } finally {
      globalThis.MutationObserver = origMO;
    }
  });
});
