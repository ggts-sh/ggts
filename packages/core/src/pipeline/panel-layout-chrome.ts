/**
 * Panel layout chrome: labs, axis titles (coord flip), formatters, legends.
 */
import type { PortableSpec, TemporalPrecision, TemporalScaleKind } from "@ggts-sh/spec";

import { FONT_METRICS } from "../layout/font-metrics.js";
import type { LayoutTheme, TemporalLayoutDomainContext, TickFormatter } from "../layout/layout.js";
import { DEFAULT_LAYOUT_THEME } from "../layout/layout.js";
import type { TextMeasurer } from "../layout/measure.js";
import { MetricsTableMeasurer } from "../layout/measure.js";
import {
  buildLegends,
  LegendLayoutError,
  type LegendInput,
  type LegendOrder,
  type ResolvedLegendAppearance,
} from "../legend.js";
import type { PositionScale } from "../scales/train.js";
import type { SceneHeading } from "../scene-heading.js";
import type { ThemeTokens } from "../theme.js";

import { makeAxisFormatter } from "./layout-helpers.js";
import { resolvePanelLayoutLabs, type HeadingWidths } from "./panel-layout-heading.js";
import type { DisplayBandFn, DisplayTemporalFn } from "./panel-layout-types.js";
import { positionConversionContext, positionValuesToNumeric } from "./temporal-position.js";
import { PipelineError, type LayerFrame, type PipelineWarning, type RunOptions } from "./types.js";

export interface PanelLayoutChrome {
  flip: boolean;
  scalesConfig: import("@ggts-sh/spec").Scales;
  title: string;
  subtitle: string;
  caption: string;
  heading: SceneHeading;
  xTitle: string;
  yTitle: string;
  hTitle: string;
  vTitle: string;
  vTitlePosition: "rotated" | "top";
  topBand: number;
  bottomBand: number;
  axisTitleBand: number;
  layoutHeight: number;
  formatX: TickFormatter | undefined;
  formatY: TickFormatter | undefined;
  formatH: TickFormatter | undefined;
  formatV: TickFormatter | undefined;
  hBreaks: readonly (number | string)[] | undefined;
  vBreaks: readonly (number | string)[] | undefined;
  freeH: boolean;
  freeV: boolean;
  displayScales: (p: number) => { h: PositionScale; v: PositionScale };
  displayTemporal: DisplayTemporalFn;
  displayBand: DisplayBandFn;
  measurer: TextMeasurer;
  layoutTheme: LayoutTheme;
  legendBlock: ReturnType<typeof buildLegends>;
}

export interface PanelLayoutChromeInput {
  flip: boolean;
  freeX: boolean;
  freeY: boolean;
  panelScales: readonly { x: PositionScale; y: PositionScale }[];
  allFrames: readonly LayerFrame[];
  labs: NonNullable<PortableSpec["labs"]>;
  scalesConfig: NonNullable<PortableSpec["scales"]>;
  xScale: PositionScale;
  yScale: PositionScale;
  xTemporalKind: TemporalScaleKind | null;
  yTemporalKind: TemporalScaleKind | null;
  xTemporalPrecision: TemporalPrecision | null;
  yTemporalPrecision: TemporalPrecision | null;
  legendInputs: readonly LegendInput[];
  legendOrder: LegendOrder;
  theme: ThemeTokens;
  layoutAxisTitleSize: number;
  layoutAxisTextSize: number;
  options: Pick<RunOptions, "width" | "height" | "measureText">;
  headingWidths: HeadingWidths;
  warnings: PipelineWarning[];
}

interface PanelLayoutDisplay {
  hTitle: string;
  vTitle: string;
  formatX: TickFormatter | undefined;
  formatY: TickFormatter | undefined;
  formatH: TickFormatter | undefined;
  formatV: TickFormatter | undefined;
  hBreaks: readonly (number | string)[] | undefined;
  vBreaks: readonly (number | string)[] | undefined;
  freeH: boolean;
  freeV: boolean;
  displayScales: (p: number) => { h: PositionScale; v: PositionScale };
  displayTemporal: DisplayTemporalFn;
  displayBand: DisplayBandFn;
}

function flipDisplayTitles(
  flip: boolean,
  xTitle: string,
  yTitle: string,
): { hTitle: string; vTitle: string } {
  return flip ? { hTitle: yTitle, vTitle: xTitle } : { hTitle: xTitle, vTitle: yTitle };
}

function flipDisplayFormatters(
  flip: boolean,
  formatX: TickFormatter | undefined,
  formatY: TickFormatter | undefined,
): { formatH: TickFormatter | undefined; formatV: TickFormatter | undefined } {
  return flip ? { formatH: formatY, formatV: formatX } : { formatH: formatX, formatV: formatY };
}

function flipDisplayBreaks(
  flip: boolean,
  xBreaks: readonly (number | string)[] | undefined,
  yBreaks: readonly (number | string)[] | undefined,
): {
  hBreaks: readonly (number | string)[] | undefined;
  vBreaks: readonly (number | string)[] | undefined;
} {
  return flip ? { hBreaks: yBreaks, vBreaks: xBreaks } : { hBreaks: xBreaks, vBreaks: yBreaks };
}

function flipDisplayFreeFlags(
  flip: boolean,
  freeX: boolean,
  freeY: boolean,
): { freeH: boolean; freeV: boolean } {
  return flip ? { freeH: freeY, freeV: freeX } : { freeH: freeX, freeV: freeY };
}

function makeDisplayScalesFn(
  flip: boolean,
  panelScales: readonly { x: PositionScale; y: PositionScale }[],
): (p: number) => { h: PositionScale; v: PositionScale } {
  return (p: number) => {
    const s = panelScales[p]!;
    return flip ? { h: s.y, v: s.x } : { h: s.x, v: s.y };
  };
}

function displayTemporalAxis(
  aesthetic: "x" | "y",
  scale: PositionScale,
  kind: TemporalScaleKind | null,
  config: NonNullable<PortableSpec["scales"]>["x"],
  panelIndex: number,
): TemporalLayoutDomainContext | undefined {
  if (scale.type === "band") return undefined;
  const configuredBreaks = config?.breaks;
  const needsContext =
    config?.includeEndpoints === true || configuredBreaks !== undefined || config?.reverse === true;
  if (scale.type === "time" && kind === null && !needsContext) return undefined;
  if (scale.type === "linear" && !needsContext) return undefined;
  const authoredBreaks = Array.isArray(configuredBreaks) ? configuredBreaks : undefined;
  return {
    aesthetic,
    panelIndex,
    ...(scale.type === "time" && kind !== null && { kind }),
    config: config ?? {},
    ...(scale.type === "time" && authoredBreaks !== undefined && { sourceBreaks: authoredBreaks }),
  };
}

function makeDisplayTemporalFn(input: {
  flip: boolean;
  xScale: PositionScale;
  yScale: PositionScale;
  scalesConfig: NonNullable<PortableSpec["scales"]>;
  xTemporalKind: TemporalScaleKind | null;
  yTemporalKind: TemporalScaleKind | null;
}): DisplayTemporalFn {
  return (panelIndex: number) => {
    const xKind = input.xTemporalKind ?? input.scalesConfig.x?.temporalKind ?? null;
    const yKind = input.yTemporalKind ?? input.scalesConfig.y?.temporalKind ?? null;
    const x = displayTemporalAxis("x", input.xScale, xKind, input.scalesConfig.x, panelIndex);
    const y = displayTemporalAxis("y", input.yScale, yKind, input.scalesConfig.y, panelIndex);
    return input.flip
      ? { ...(y !== undefined && { h: y }), ...(x !== undefined && { v: x }) }
      : { ...(x !== undefined && { h: x }), ...(y !== undefined && { v: y }) };
  };
}

function makeDisplayBandFn(
  flip: boolean,
  xScale: PositionScale,
  yScale: PositionScale,
  scalesConfig: NonNullable<PortableSpec["scales"]>,
): DisplayBandFn {
  return (panelIndex: number) => {
    const x =
      xScale.type === "band"
        ? { aesthetic: "x" as const, panelIndex, config: scalesConfig.x ?? {} }
        : undefined;
    const y =
      yScale.type === "band"
        ? { aesthetic: "y" as const, panelIndex, config: scalesConfig.y ?? {} }
        : undefined;
    return flip
      ? { ...(y !== undefined && { h: y }), ...(x !== undefined && { v: x }) }
      : { ...(x !== undefined && { h: x }), ...(y !== undefined && { v: y }) };
  };
}

function resolvePanelLayoutDisplay(input: {
  flip: boolean;
  freeX: boolean;
  freeY: boolean;
  panelScales: readonly { x: PositionScale; y: PositionScale }[];
  scalesConfig: NonNullable<PortableSpec["scales"]>;
  xScale: PositionScale;
  yScale: PositionScale;
  xTemporalKind: TemporalScaleKind | null;
  yTemporalKind: TemporalScaleKind | null;
  xTemporalPrecision: TemporalPrecision | null;
  yTemporalPrecision: TemporalPrecision | null;
  xTitle: string;
  yTitle: string;
  warnings: PipelineWarning[];
}): PanelLayoutDisplay {
  const {
    flip,
    freeX,
    freeY,
    panelScales,
    scalesConfig,
    xScale,
    yScale,
    xTitle,
    yTitle,
    warnings,
  } = input;

  const formatX = makeAxisFormatter(
    "x",
    xScale,
    scalesConfig.x,
    warnings,
    input.xTemporalKind,
    input.xTemporalPrecision,
  );
  const formatY = makeAxisFormatter(
    "y",
    yScale,
    scalesConfig.y,
    warnings,
    input.yTemporalKind,
    input.yTemporalPrecision,
  );
  const { hTitle, vTitle } = flipDisplayTitles(flip, xTitle, yTitle);
  const { formatH, formatV } = flipDisplayFormatters(flip, formatX, formatY);
  const convertedBreaks = (axis: "x" | "y"): (number | string)[] | undefined => {
    const config = scalesConfig[axis];
    let breaks: (number | string)[] | undefined;
    const authoredBreaks = config?.breaks;
    if (authoredBreaks !== undefined) {
      const scale = axis === "x" ? xScale : yScale;
      if (authoredBreaks === "endpoints") return undefined;
      if (scale.type === "band") return authoredBreaks.slice();
      const converted = positionValuesToNumeric(
        authoredBreaks,
        positionConversionContext(config),
      ).values;
      if ([...converted].some((value) => !Number.isFinite(value))) {
        throw new PipelineError(
          "invalid-scale-breaks",
          `/scales/${axis}/breaks`,
          `One or more ${axis} breaks do not match the scale's numeric or temporal parser.`,
        );
      }
      breaks = [...converted];
    }
    return breaks;
  };
  const { hBreaks, vBreaks } = flipDisplayBreaks(flip, convertedBreaks("x"), convertedBreaks("y"));
  const { freeH, freeV } = flipDisplayFreeFlags(flip, freeX, freeY);
  const displayScales = makeDisplayScalesFn(flip, panelScales);
  const displayTemporal = makeDisplayTemporalFn(input);
  const displayBand = makeDisplayBandFn(flip, xScale, yScale, scalesConfig);

  return {
    hTitle,
    vTitle,
    formatX,
    formatY,
    formatH,
    formatV,
    hBreaks,
    vBreaks,
    freeH,
    freeV,
    displayScales,
    displayTemporal,
    displayBand,
  };
}

function legendArtworkType(legend: LegendInput): ResolvedLegendAppearance["type"] {
  return (
    legend.appearance?.type ??
    (legend.kind === "ramp" ? "colorbar" : legend.kind === "steps" ? "colorsteps" : "legend")
  );
}

function legendAppearance(legend: LegendInput, theme: ThemeTokens): ResolvedLegendAppearance {
  return {
    type: legendArtworkType(legend),
    title: legend.appearance?.title ?? legend.title,
    order: legend.appearance?.order ?? 0,
    position: legend.appearance?.position ?? "auto",
    direction: legend.appearance?.direction ?? "auto",
    ...legend.appearance,
    ...(legend.kind === "discrete" &&
      legend.appearance?.titlePosition === undefined &&
      theme.legendTitlePosition !== undefined && {
        titlePosition: theme.legendTitlePosition,
      }),
    ...(legend.kind === "discrete" && {
      keySize: legend.appearance?.keySize ?? theme.legendKeySize,
    }),
    theme: {
      titleSize: theme.guideTitleSize,
      labelSize: theme.axisTextSize,
      keyGap: theme.legendKeyGap,
      rowGap: theme.legendRowGap,
      blockGap: theme.guideBlockGap,
      colorbarThickness: theme.colorbarThickness,
      colorbarLength: theme.colorbarLengthMin,
      ...legend.appearance?.theme,
    },
  };
}

function resolvePanelLayoutLegends(input: {
  legendInputs: readonly LegendInput[];
  legendOrder: LegendOrder;
  theme: ThemeTokens;
  layoutAxisTextSize: number;
  options: Pick<RunOptions, "width" | "height" | "measureText">;
}): {
  measurer: TextMeasurer;
  layoutTheme: LayoutTheme;
  legendBlock: ReturnType<typeof buildLegends>;
} {
  const { theme, options } = input;
  const measurer = options.measureText ?? new MetricsTableMeasurer(FONT_METRICS, theme.fontFamily);
  const layoutTheme = {
    ...DEFAULT_LAYOUT_THEME,
    ...(theme.compactLayout === true && {
      marginPriors: { top: 0, right: 0, bottom: 0, left: 0 },
      minMargins: { top: 0, right: 0, bottom: 0, left: 0 },
      maxMarginFraction: 1,
    }),
    fontSize: input.layoutAxisTextSize,
    tickLength: theme.ticksX || theme.ticksY ? theme.tickLength : 0,
    tickLabelGap: theme.ticksX || theme.ticksY ? 3 : 5,
  };
  const legendInputs = input.legendInputs.map((legend) => ({
    ...legend,
    appearance: legendAppearance(legend, theme),
  })) as typeof input.legendInputs;
  try {
    const legendBlock = buildLegends(
      legendInputs,
      input.legendOrder,
      measurer,
      Math.max(48, options.width * 0.35),
      options.width,
      options.height,
    );
    return { measurer, layoutTheme, legendBlock };
  } catch (error) {
    if (error instanceof LegendLayoutError) {
      throw new PipelineError(
        "guide-layout-overflow",
        `/guides/${error.scale}`,
        `${error.message} ${error.recovery}`,
      );
    }
    throw error;
  }
}

export function resolvePanelLayoutChrome(input: PanelLayoutChromeInput): PanelLayoutChrome {
  const vTitlePosition = input.theme.yTitlePosition ?? "rotated";
  const legends = resolvePanelLayoutLegends({
    legendInputs: input.legendInputs,
    legendOrder: input.legendOrder,
    theme: input.theme,
    layoutAxisTextSize: input.layoutAxisTextSize,
    options: input.options,
  });
  const labsChrome = resolvePanelLayoutLabs({
    allFrames: input.allFrames,
    labs: input.labs,
    theme: input.theme,
    axisTitleSize: input.layoutAxisTitleSize,
    height: input.options.height,
    flip: input.flip,
    yTitlePosition: vTitlePosition,
    measurer: legends.measurer,
    headingWidths: input.headingWidths,
  });
  const display = resolvePanelLayoutDisplay({
    flip: input.flip,
    freeX: input.freeX,
    freeY: input.freeY,
    panelScales: input.panelScales,
    scalesConfig: input.scalesConfig,
    xScale: input.xScale,
    yScale: input.yScale,
    xTemporalKind: input.xTemporalKind,
    yTemporalKind: input.yTemporalKind,
    xTemporalPrecision: input.xTemporalPrecision,
    yTemporalPrecision: input.yTemporalPrecision,
    xTitle: labsChrome.xTitle,
    yTitle: labsChrome.yTitle,
    warnings: input.warnings,
  });
  return {
    flip: input.flip,
    scalesConfig: input.scalesConfig,
    vTitlePosition,
    ...labsChrome,
    ...display,
    ...legends,
  };
}
