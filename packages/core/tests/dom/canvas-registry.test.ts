import { afterEach, describe, expect, it } from "bun:test";

import * as canvas from "../../src/dom/canvas-entry.js";
import * as dom from "../../src/dom/index.js";
import type { CanvasPainter } from "../../src/dom/index.js";

afterEach(() => {
  dom.registerCanvasPainter(null);
});

describe("canvas painter registry", () => {
  it("starts empty and stores or clears the active painter", () => {
    expect(dom.getCanvasPainter()).toBeNull();
    const stub: CanvasPainter = () => true;
    dom.registerCanvasPainter(stub);
    expect(dom.getCanvasPainter()).toBe(stub);
    dom.registerCanvasPainter(null);
    expect(dom.getCanvasPainter()).toBeNull();
  });

  it("exposes the canvas subpath helpers and registers paintStratum synchronously", () => {
    expect(typeof canvas.paintStratum).toBe("function");
    expect(typeof canvas.drawStratum).toBe("function");
    expect(typeof canvas.drawBatch).toBe("function");
    expect(typeof canvas.cssColorResolver).toBe("function");
    expect(typeof canvas.drawClippedToPanel).toBe("function");
    expect(typeof canvas.sizeCanvasForDpr).toBe("function");
    expect(typeof canvas.registerCanvas).toBe("function");

    expect(dom.getCanvasPainter()).toBeNull();
    canvas.registerCanvas();
    expect(dom.getCanvasPainter()).toBe(canvas.paintStratum);
  });
});
