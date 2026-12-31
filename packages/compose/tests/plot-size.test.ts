import { describe, expect, it } from "bun:test";

import { isContainerWidthProp, plotLabel, resolvePlotSize } from "../src/plot-size.js";

describe("isContainerWidthProp", () => {
  it("is true for omitted and container width props", () => {
    const props: { width?: number | "container" } = {};
    expect(isContainerWidthProp(props.width)).toBe(true);
    expect(isContainerWidthProp("container")).toBe(true);
  });

  it("is false for fixed numeric widths", () => {
    expect(isContainerWidthProp(640)).toBe(false);
    expect(isContainerWidthProp(0)).toBe(false);
  });
});

describe("resolvePlotSize", () => {
  it("uses container measure then assembled then DEFAULT_PLOT_WIDTH_PX in container mode", () => {
    expect(
      resolvePlotSize({
        width: "container",
        height: undefined,
        containerWidth: 500,
        assembledWidth: 320,
        assembledHeight: 200,
      }),
    ).toEqual({ width: 500, height: 200 });
    expect(
      resolvePlotSize({
        width: undefined,
        height: undefined,
        containerWidth: null,
        assembledWidth: 320,
        assembledHeight: undefined,
      }),
    ).toEqual({ width: 320, height: 400 });
    expect(
      resolvePlotSize({
        width: "container",
        height: undefined,
        containerWidth: null,
        assembledWidth: undefined,
        assembledHeight: undefined,
      }),
    ).toEqual({ width: 832, height: 400 });
  });

  it("uses the fixed width prop without assembled fallback", () => {
    expect(
      resolvePlotSize({
        width: 800,
        height: 300,
        containerWidth: 100,
        assembledWidth: 320,
        assembledHeight: 200,
      }),
    ).toEqual({ width: 800, height: 300 });
  });
});

describe("plotLabel", () => {
  it("prefers explicit ariaLabel, then non-empty labsTitle, then fallbackLabel, then Chart", () => {
    expect(
      plotLabel({
        ariaLabel: "Explicit",
        labsTitle: "Title",
        fallbackLabel: "Scene",
      }),
    ).toBe("Explicit");
    expect(plotLabel({ ariaLabel: "", labsTitle: "Title", fallbackLabel: "Scene" })).toBe("");
    expect(plotLabel({ labsTitle: "Title", fallbackLabel: "Scene" })).toBe("Title");
    expect(plotLabel({ labsTitle: "", fallbackLabel: "Scene" })).toBe("Scene");
    expect(plotLabel({ fallbackLabel: "Scene" })).toBe("Scene");
    expect(plotLabel({})).toBe("Chart");
  });
});
