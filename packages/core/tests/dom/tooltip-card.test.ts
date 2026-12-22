import { describe, expect, it } from "bun:test";

import { tooltipCardPosition, type TooltipCardPositionInput } from "../../src/dom/tooltip-card.js";

const at = (x: number, y: number, extra: Partial<TooltipCardPositionInput> = {}) =>
  tooltipCardPosition({
    x,
    y,
    cardWidth: 100,
    cardHeight: 60,
    viewportWidth: 1000,
    viewportHeight: 500,
    side: "right",
    ...extra,
  });

describe("tooltipCardPosition", () => {
  it("moves the card by the same distance as the point", () => {
    expect(at(200, 100)).toEqual({ left: 210, top: 110, side: "right" });
    expect(at(203, 98)).toEqual({ left: 213, top: 108, side: "right" });
  });

  it("changes side only when the card does not fit in the viewport", () => {
    expect(at(882, 100).left).toBe(892);
    expect(at(883, 100)).toEqual({ left: 773, top: 110, side: "left" });
  });

  it("keeps its side when the next card is narrower", () => {
    expect(at(883, 100, { cardWidth: 40 }).side).toBe("right");
    expect(at(883, 100, { cardWidth: 40, side: "left" }).side).toBe("left");
    expect(at(40, 100, { side: "left" }).side).toBe("right");
  });

  it("slides along the bottom edge, beside the point", () => {
    expect(at(200, 422).top).toBe(432);
    expect(at(200, 480)).toEqual({ left: 210, top: 432, side: "right" });
  });

  it("goes below or above the point when neither side has room, and stays there", () => {
    const narrow = { viewportWidth: 150 };
    expect(at(75, 100, narrow)).toEqual({ left: 42, top: 110, side: "below" });
    expect(at(75, 480, narrow)).toEqual({ left: 42, top: 410, side: "above" });
    expect(at(75, 100, { ...narrow, side: "above" })).toEqual({ left: 42, top: 30, side: "above" });
  });

  it("stays in a viewport that is smaller than the card", () => {
    expect(at(40, 30, { viewportWidth: 90, viewportHeight: 50 })).toMatchObject({
      left: 8,
      top: 8,
    });
  });

  it("leaves the viewport together with its point", () => {
    expect(at(200, -30).top).toBe(-20);
    expect(at(200, 520).top).toBe(530);
  });
});
