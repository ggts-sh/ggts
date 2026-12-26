/**
 * Shared legend hit-target geometry, accessible labels, and clear-control layout.
 *
 * Reuses legend builder layout constants directly so DOM targets stay aligned
 * with rendered SVG swatches across hosts.
 */
import {
  LEGEND_ROW_HEIGHT,
  LEGEND_STEP_HEIGHT,
  LEGEND_TITLE_HEIGHT,
  PADDING as LEGEND_PADDING,
} from "./legend-build-shared.js";
import type { InteractiveLegendEntry } from "./legend-focus.js";

export { LEGEND_PADDING, LEGEND_ROW_HEIGHT, LEGEND_STEP_HEIGHT, LEGEND_TITLE_HEIGHT };

/** WCAG 2.2 minimum target size for dense interactive legend controls. */
export const LEGEND_MIN_TARGET_SIZE = 24;

export const CLEAR_CONTROL_GAP_PX = 4;
export const CLEAR_CONTROL_HEIGHT_PX = 24;
const CLEAR_CONTROL_WIDTH_PX = 44;

/** Grace period after pointer leaves legend chrome before Clear fades. */
export const CLEAR_HIDE_DELAY_MS = 2500;

export type LegendTargetRect = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

export type ClearControlLayoutInput = {
  readonly legendFocusEnabled: boolean;
  readonly pressedScale: string | null;
  readonly legends: readonly {
    readonly scale: string;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly position?: "right" | "bottom";
    readonly direction?: "vertical" | "horizontal";
  }[];
  readonly sceneWidth: number;
  readonly sceneHeight: number;
};

export type ClearControlLayout = {
  readonly left: number;
  readonly top: number;
};

/**
 * Side titles shift keys via entry.x, and scene keys draw at entry.x + padding.
 * Left side titles reserve leading padding that keys skip; targets start at the
 * key glyph so title text stays outside the hit area.
 */
function targetStart(target: InteractiveLegendEntry): number {
  if (target.legend.type === "steps") return LEGEND_PADDING + (target.entry.x ?? 0);
  const { titleHeight, titleX, entries } = target.legend;
  const leading =
    titleHeight === 0 && titleX === LEGEND_PADDING && (entries[0]?.x ?? 0) > 0 ? LEGEND_PADDING : 0;
  return leading + (target.entry.x ?? 0);
}

/** Right-hand titles occupy the legend box beyond this x; hit targets stop before it. */
function contentRight(target: InteractiveLegendEntry): number {
  if (target.legend.type === "steps") return target.legend.width;
  const { titleHeight, titleX, width } = target.legend;
  return titleHeight === 0 && titleX !== undefined && titleX > LEGEND_PADDING
    ? Math.min(width, titleX)
    : width;
}

/**
 * Compute scene-local hit-target geometry for one interactive legend entry.
 * Both horizontal and vertical colorsteps targets stay swatch-only at
 * `Math.max(24, stepWidth)` so clicks never fall ambiguously on labels.
 */
export function resolveLegendTargetRect(
  entries: readonly InteractiveLegendEntry[],
  index: number,
): LegendTargetRect {
  const target = entries[index]!;
  const start = targetStart(target);
  const left = target.legend.x + start;
  const top =
    target.legend.type === "steps"
      ? target.legend.y +
        (target.legend.title === "" ? 0 : (target.legend.titleHeight ?? LEGEND_TITLE_HEIGHT)) +
        target.entry.y
      : target.legend.y + target.entry.y;
  const height = Math.max(
    LEGEND_MIN_TARGET_SIZE,
    target.legend.type === "steps"
      ? (target.legend.stepHeight ?? LEGEND_STEP_HEIGHT)
      : (target.entry.height ?? LEGEND_ROW_HEIGHT),
  );
  let width: number;
  if (target.legend.type === "steps") {
    width = Math.max(LEGEND_MIN_TARGET_SIZE, target.legend.stepWidth);
  } else if (target.legend.direction === "horizontal") {
    const next = entries[index + 1];
    const end =
      next?.legend === target.legend && next.entry.y === target.entry.y
        ? targetStart(next)
        : contentRight(target);
    width = Math.max(LEGEND_MIN_TARGET_SIZE, end - start);
  } else {
    width = Math.max(LEGEND_MIN_TARGET_SIZE, contentRight(target) - start);
  }
  return { left, top, width, height };
}

/** Canonical accessible label for an interactive legend target button. */
export function legendTargetAriaLabel(target: InteractiveLegendEntry): string {
  const scale = target.identity.scale;
  const aesthetics = target.legend.aesthetics ?? [scale];
  return `${target.legend.title || scale}: ${target.entry.fullLabel ?? target.entry.label} (${aesthetics.join(" + ")} legend)`;
}

/** Scene-local, collision-safe position for a pressed legend's Clear control. */
export function resolveClearControlLayout(
  input: ClearControlLayoutInput,
): ClearControlLayout | null {
  if (!input.legendFocusEnabled || input.pressedScale === null) return null;
  const legend = input.legends.find((entry) => entry.scale === input.pressedScale);
  if (legend === undefined) return null;

  const position = legend.position ?? "right";
  const direction = legend.direction ?? (position === "bottom" ? "horizontal" : "vertical");
  const gap = CLEAR_CONTROL_GAP_PX;
  const btnW = CLEAR_CONTROL_WIDTH_PX;
  const btnH = CLEAR_CONTROL_HEIGHT_PX;
  const maxLeft = Math.max(gap, input.sceneWidth - btnW - gap);
  const maxTop = Math.max(gap, input.sceneHeight - btnH - gap);
  const clamp = (left: number, top: number): ClearControlLayout => ({
    left: Math.min(Math.max(gap, left), maxLeft),
    top: Math.min(Math.max(gap, top), maxTop),
  });
  const overlapsLegend = (layout: ClearControlLayout): boolean => {
    const right = layout.left + btnW;
    const bottom = layout.top + btnH;
    const legRight = legend.x + legend.width;
    const legBottom = legend.y + legend.height;
    return !(
      right <= legend.x ||
      layout.left >= legRight ||
      bottom <= legend.y ||
      layout.top >= legBottom
    );
  };
  const candidates: ClearControlLayout[] =
    position === "bottom" || direction === "horizontal"
      ? [
          clamp(legend.x + legend.width + gap, legend.y + Math.max(0, (legend.height - btnH) / 2)),
          clamp(legend.x, legend.y + legend.height + gap),
          clamp(legend.x, legend.y - gap - btnH),
        ]
      : [
          clamp(legend.x, legend.y + legend.height + gap),
          clamp(legend.x, legend.y - gap - btnH),
          clamp(legend.x - gap - btnW, legend.y),
        ];

  for (const candidate of candidates) {
    if (!overlapsLegend(candidate)) return candidate;
  }
  return candidates[0] ?? null;
}

/**
 * Whether the Clear control should paint (opacity / pointer-events) while a
 * series remains pressed. Host owns the hide timer.
 */
export function shouldRevealClearControl(input: {
  readonly pressed: boolean;
  readonly chromeActive: boolean;
  readonly hideElapsed: boolean;
}): boolean {
  if (!input.pressed) return false;
  if (input.chromeActive) return true;
  return !input.hideElapsed;
}
