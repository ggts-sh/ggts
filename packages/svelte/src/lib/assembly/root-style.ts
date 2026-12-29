/**
 * Pure plot-root inline style assembly (shared by GGPlot and GGPlotStatic).
 * Kept free of interaction imports so GGPlotStatic never pulls @ggts-sh/core/interaction.
 */

export type PlotRootStyleInput = {
  /**
   * When true, emit the full size box (`height`, plus `width:100%` for
   * container-width plots) before theme tokens: canvas strata are out of
   * flow and overlays need a definite box.
   */
  readonly needsSizedBox: boolean;
  /** True when the width prop is undefined or `"container"`. */
  readonly containerWidth: boolean;
  /** Fixed-width CSS uses scene dimensions (model scene with resolved fallback). */
  readonly sceneWidth: number;
  readonly sceneHeight: number;
  readonly themeStyle: string;
};

/**
 * Root `style` attribute value.
 * A fixed-width root always carries `width`: `container-type: inline-size`
 * zeroes its intrinsic inline size, so the svg cannot size it (#2084).
 * Sized box adds `height` (or `width:100%` for container-width plots), then
 * raw `themeStyle` (no extra separator).
 * Empty concatenation → `undefined`.
 */
export function plotRootInlineStyle(input: PlotRootStyleInput): string | undefined {
  const sizeCss = input.needsSizedBox
    ? `width:${input.containerWidth ? "100%" : `${input.sceneWidth}px`};height:${input.sceneHeight}px;`
    : input.containerWidth
      ? ""
      : `width:${input.sceneWidth}px;`;
  return `${sizeCss}${input.themeStyle}` || undefined;
}
