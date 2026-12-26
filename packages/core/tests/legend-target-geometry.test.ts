import { describe, expect, it } from "bun:test";

import {
  buildInteractiveLegendEntries,
  CLEAR_CONTROL_GAP_PX,
  CLEAR_CONTROL_HEIGHT_PX,
  LEGEND_MIN_TARGET_SIZE,
  LEGEND_PADDING,
  LEGEND_ROW_HEIGHT,
  LEGEND_STEP_HEIGHT,
  LEGEND_TITLE_HEIGHT,
  legendTargetAriaLabel,
  resolveClearControlLayout,
  resolveLegendTargetRect,
  shouldRevealClearControl,
} from "../src/interaction-entry.js";
import type { SceneDiscreteLegend, SceneStepsLegend } from "../src/scene.js";

const discreteFill: SceneDiscreteLegend = {
  type: "discrete",
  scale: "fill",
  title: "Channel",
  x: 100,
  y: 12,
  width: 10,
  height: 72,
  swatchSize: 12,
  entries: [
    { value: "web", label: "Web", color: "#123456", y: 18 },
    { value: "store", label: "Store", color: "#654321", y: 42 },
  ],
};

describe("legend builder constants", () => {
  it("shares padding, title, row, step, and min target constants", () => {
    expect(LEGEND_PADDING).toBe(4);
    expect(LEGEND_TITLE_HEIGHT).toBe(18);
    expect(LEGEND_ROW_HEIGHT).toBe(24);
    expect(LEGEND_STEP_HEIGHT).toBe(24);
    expect(LEGEND_MIN_TARGET_SIZE).toBe(24);
    expect(CLEAR_CONTROL_GAP_PX).toBe(4);
    expect(CLEAR_CONTROL_HEIGHT_PX).toBe(24);
  });
});

describe("resolveLegendTargetRect", () => {
  it("applies min target width of 24 when vertical discrete legend width is smaller", () => {
    const entries = buildInteractiveLegendEntries([discreteFill]);
    expect(resolveLegendTargetRect(entries, 0)).toEqual({
      left: 100,
      top: 30,
      width: 24,
      height: 24,
    });
  });

  it("extends a row-ending horizontal discrete target to the legend edge", () => {
    const horizontal: SceneDiscreteLegend = {
      ...discreteFill,
      direction: "horizontal",
      width: 180,
      entries: [
        { value: "web", label: "Web", color: "#123456", x: 0, y: 18 },
        { value: "store", label: "Store", color: "#654321", x: 80, y: 18 },
        { value: "partner", label: "Partner", color: "#abcdef", x: 0, y: 42 },
      ],
    };
    const entries = buildInteractiveLegendEntries([horizontal]);
    expect(resolveLegendTargetRect(entries, 1)).toEqual({
      left: 180,
      top: 30,
      width: 100,
      height: 24,
    });
  });

  it("starts a left-title target at the key and stops before a right-hand title", () => {
    const leftTitle: SceneDiscreteLegend = {
      ...discreteFill,
      titleHeight: 0,
      titleX: 4,
      width: 180,
      entries: [{ value: "web", label: "Web", color: "#123456", x: 60, y: 4, height: 24 }],
    };
    const leftEntries = buildInteractiveLegendEntries([leftTitle]);
    expect(resolveLegendTargetRect(leftEntries, 0)).toEqual({
      left: 164,
      top: 16,
      width: 116,
      height: 24,
    });

    const rightTitle: SceneDiscreteLegend = {
      ...discreteFill,
      titleHeight: 0,
      titleX: 120,
      width: 180,
      entries: [{ value: "web", label: "Web", color: "#123456", x: 0, y: 4, height: 24 }],
    };
    const rightEntries = buildInteractiveLegendEntries([rightTitle]);
    expect(resolveLegendTargetRect(rightEntries, 0)).toEqual({
      left: 100,
      top: 16,
      width: 120,
      height: 24,
    });
  });

  it("keeps both vertical and horizontal colorsteps targets swatch-only", () => {
    const verticalSteps: SceneStepsLegend = {
      type: "steps",
      scale: "fill",
      title: "Score",
      titleHeight: 18,
      labelSize: 11,
      x: 100,
      y: 12,
      width: 140,
      height: 84,
      direction: "vertical",
      stepWidth: 12,
      stepHeight: 24,
      entries: [
        {
          value: 10,
          lower: 10,
          upper: 20,
          upperInclusive: true,
          label: "10–20",
          color: "#eee",
          x: 0,
          y: 0,
        },
        {
          value: 0,
          lower: 0,
          upper: 10,
          upperInclusive: false,
          label: "0–10",
          color: "#111",
          x: 0,
          y: 24,
        },
      ],
    };
    const verticalEntries = buildInteractiveLegendEntries([verticalSteps]);
    expect(resolveLegendTargetRect(verticalEntries, 0)).toEqual({
      left: 104,
      top: 30,
      width: 24,
      height: 24,
    });
    expect(resolveLegendTargetRect(verticalEntries, 1)).toEqual({
      left: 104,
      top: 54,
      width: 24,
      height: 24,
    });

    const horizontalSteps: SceneStepsLegend = {
      ...verticalSteps,
      direction: "horizontal",
      width: 160,
      height: 68,
      stepWidth: 48,
      entries: [
        {
          value: 0,
          lower: 0,
          upper: 10,
          upperInclusive: false,
          label: "0–10 wide label",
          color: "#111",
          x: 0,
          y: 0,
        },
        {
          value: 10,
          lower: 10,
          upper: 20,
          upperInclusive: true,
          label: "10–20 wide label",
          color: "#eee",
          x: 48,
          y: 0,
        },
      ],
    };
    const horizontalEntries = buildInteractiveLegendEntries([horizontalSteps]);
    expect(resolveLegendTargetRect(horizontalEntries, 0)).toEqual({
      left: 104,
      top: 30,
      width: 48,
      height: 24,
    });
    expect(resolveLegendTargetRect(horizontalEntries, 1)).toEqual({
      left: 152,
      top: 30,
      width: 48,
      height: 24,
    });
  });
});

describe("legendTargetAriaLabel", () => {
  it("uses fullLabel when present and lists merged aesthetics", () => {
    const merged: SceneDiscreteLegend = {
      ...discreteFill,
      aesthetics: ["fill", "shape"],
      entries: [{ value: "web", label: "W…", fullLabel: "Web channel", color: "#123456", y: 0 }],
    };
    const [entry] = buildInteractiveLegendEntries([merged]);
    expect(legendTargetAriaLabel(entry!)).toBe("Channel: Web channel (fill + shape legend)");
  });
});

describe("resolveClearControlLayout", () => {
  it("returns null when focus is off or no legend is pressed", () => {
    expect(
      resolveClearControlLayout({
        legendFocusEnabled: false,
        pressedScale: "fill",
        legends: [discreteFill],
        sceneWidth: 400,
        sceneHeight: 300,
      }),
    ).toBeNull();
    expect(
      resolveClearControlLayout({
        legendFocusEnabled: true,
        pressedScale: null,
        legends: [discreteFill],
        sceneWidth: 400,
        sceneHeight: 300,
      }),
    ).toBeNull();
  });

  it("places clear adjacent to the pressed legend without overlapping it", () => {
    expect(
      resolveClearControlLayout({
        legendFocusEnabled: true,
        pressedScale: "fill",
        legends: [{ ...discreteFill, x: 300, y: 40, width: 80, height: 60 }],
        sceneWidth: 400,
        sceneHeight: 300,
      }),
    ).toEqual({ left: 300, top: 104 });
  });
});

describe("shouldRevealClearControl", () => {
  it("keeps clear visible while pressed and active or before delay elapses", () => {
    expect(
      shouldRevealClearControl({ pressed: false, chromeActive: true, hideElapsed: false }),
    ).toBe(false);
    expect(shouldRevealClearControl({ pressed: true, chromeActive: true, hideElapsed: true })).toBe(
      true,
    );
    expect(
      shouldRevealClearControl({ pressed: true, chromeActive: false, hideElapsed: false }),
    ).toBe(true);
    expect(
      shouldRevealClearControl({ pressed: true, chromeActive: false, hideElapsed: true }),
    ).toBe(false);
  });
});
