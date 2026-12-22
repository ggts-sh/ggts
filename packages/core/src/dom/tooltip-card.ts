/// <reference lib="dom" />

/** Distance from the point to the card, in CSS pixels. */
const OFFSET = 10;
/** Smallest distance from the card to the edge of the viewport, in CSS pixels. */
const EDGE = 8;

type TooltipCardSide = "left" | "right";

export type TooltipCardPositionInput = {
  /** The point that the card describes, in client pixels. */
  readonly x: number;
  readonly y: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  /** The side that the card is on now. The card keeps this side while it fits there. */
  readonly side: TooltipCardSide;
};

/**
 * Client position of a tooltip card beside its point. Only the viewport limits
 * the card. The card changes side when its side has no room, and slides along
 * the vertical edge instead of a jump above the point.
 */
export function tooltipCardPosition(input: TooltipCardPositionInput): {
  readonly left: number;
  readonly top: number;
  readonly side: TooltipCardSide;
} {
  const { x, y, cardWidth, cardHeight, viewportWidth, viewportHeight, side } = input;
  const leftOf = x - OFFSET - cardWidth;
  const rightOf = x + OFFSET;
  const below = y + OFFSET;
  const maxLeft = viewportWidth - EDGE - cardWidth;
  const maxTop = viewportHeight - EDGE - cardHeight;
  // A point that scrolls out of view takes its card with it.
  if (x < 0 || y < 0 || x > viewportWidth || y > viewportHeight)
    return { left: side === "right" ? rightOf : leftOf, top: below, side };
  const fits = { left: leftOf >= EDGE, right: rightOf <= maxLeft };
  if (!fits.left && !fits.right)
    return {
      left: Math.max(EDGE, Math.min(rightOf, maxLeft)),
      top: below <= maxTop ? below : Math.max(EDGE, y - OFFSET - cardHeight),
      side,
    };
  const next = fits[side] ? side : side === "right" ? "left" : "right";
  return {
    left: next === "right" ? rightOf : leftOf,
    top: Math.max(EDGE, Math.min(below, maxTop)),
    side: next,
  };
}

/** A point in scene coordinates, and the size of the scene that contains it. */
export type TooltipCardTarget = {
  readonly x: number;
  readonly y: number;
  readonly sceneWidth: number;
  readonly sceneHeight: number;
};

export type TooltipCard = {
  place(target: TooltipCardTarget): void;
  detach(): void;
};

/**
 * Show a tooltip card in the top layer and keep it beside its point. In the top
 * layer no ancestor can clip the card and no later chart can cover it. The card
 * must have `popover="manual"`, and its parent must be the plot root.
 *
 * shortcut: a pinned card stays visible when a nested scroll area hides its
 * mark. Add an IntersectionObserver on the plot root if that matters.
 */
export function attachTooltipCard(card: HTMLElement): TooltipCard {
  let target: TooltipCardTarget | null = null;
  let side: TooltipCardSide = "right";
  const update = () => {
    const plot = card.parentElement;
    if (target === null || plot === null) return;
    const rect = plot.getBoundingClientRect();
    const viewport = card.ownerDocument.documentElement;
    const position = tooltipCardPosition({
      x: rect.left + (target.x * rect.width) / target.sceneWidth,
      y: rect.top + (target.y * rect.height) / target.sceneHeight,
      cardWidth: card.offsetWidth,
      cardHeight: card.offsetHeight,
      viewportWidth: viewport.clientWidth,
      viewportHeight: viewport.clientHeight,
      side,
    });
    side = position.side;
    card.style.left = `${position.left}px`;
    card.style.top = `${position.top}px`;
  };
  if (!card.matches(":popover-open")) card.showPopover();
  // The body changes size when content above the plot moves the plot.
  const observer = new ResizeObserver(update);
  observer.observe(card);
  observer.observe(card.ownerDocument.body);
  window.addEventListener("scroll", update, { capture: true, passive: true });
  window.addEventListener("resize", update);
  return {
    place(next) {
      target = next;
      update();
    },
    detach() {
      observer.disconnect();
      window.removeEventListener("scroll", update, { capture: true });
      window.removeEventListener("resize", update);
      card.style.removeProperty("left");
      card.style.removeProperty("top");
    },
  };
}
