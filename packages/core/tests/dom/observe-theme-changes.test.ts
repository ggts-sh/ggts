import { describe, expect, it } from "bun:test";
import { fromPartial } from "@total-typescript/shoehorn";

import { observeThemeChanges } from "../../src/dom/index.js";

function installMutationObserverMock() {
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

  return {
    observed,
    trigger() {
      trigger!();
    },
    get disconnected() {
      return disconnected;
    },
    restore() {
      globalThis.MutationObserver = origMO;
    },
  };
}

describe("observeThemeChanges", () => {
  it("observes documentElement class/data-theme/style and local container class/style", () => {
    const mock = installMutationObserverMock();
    try {
      const docEl = fromPartial<HTMLElement>({});
      const container = fromPartial<Element>({
        ownerDocument: { documentElement: docEl },
      });
      let changes = 0;
      const stop = observeThemeChanges(container, () => {
        changes += 1;
      });
      expect(mock.observed).toEqual([
        {
          target: docEl,
          options: { attributes: true, attributeFilter: ["class", "data-theme", "style"] },
        },
        {
          target: container,
          options: { attributes: true, attributeFilter: ["class", "style"] },
        },
      ]);
      mock.trigger();
      expect(changes).toBe(1);
      stop();
      expect(mock.disconnected).toBe(true);
    } finally {
      mock.restore();
    }
  });

  it("still observes documentElement when container is null", () => {
    const origDoc = globalThis.document;
    const mock = installMutationObserverMock();
    const docEl = fromPartial<HTMLElement>({});
    globalThis.document = fromPartial<Document>({ documentElement: docEl });

    try {
      let changes = 0;
      const stop = observeThemeChanges(null, () => {
        changes += 1;
      });
      expect(mock.observed).toEqual([
        {
          target: docEl,
          options: { attributes: true, attributeFilter: ["class", "data-theme", "style"] },
        },
      ]);
      mock.trigger();
      expect(changes).toBe(1);
      stop();
      expect(mock.disconnected).toBe(true);
    } finally {
      mock.restore();
      globalThis.document = origDoc;
    }
  });
});
