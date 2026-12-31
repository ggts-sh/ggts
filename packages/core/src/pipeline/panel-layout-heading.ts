import { humanizeFieldTitle } from "@ggts-sh/spec/internal";
import { type PortableSpec } from "@ggts-sh/spec";

import type { TextMeasurer } from "../layout/measure.js";
import { wrapTextLines } from "../legend-build-shared.js";
import type { SceneHeading } from "../scene-heading.js";
import type { ThemeTokens } from "../theme.js";

import { AXIS_TITLE_BAND, CAPTION_BAND, SUBTITLE_BAND, TITLE_BAND } from "./layout-helpers.js";
import type { LayerFrame } from "./types.js";

export interface HeadingWidths {
  title: number;
  caption: number;
}

function layoutPlotHeading(input: {
  title: string;
  subtitle: string;
  caption: string;
  theme: ThemeTokens;
  measurer: TextMeasurer;
  widths: HeadingWidths;
}): { heading: SceneHeading; extraTopBand: number; extraBottomBand: number } {
  const { theme, measurer } = input;
  const titleWidth = Math.max(1, input.widths.title);
  const captionWidth = Math.max(1, input.widths.caption);
  const title = measureHeading(input.title, titleWidth, measurer, theme.titleSize);
  const subtitle = measureHeading(input.subtitle, titleWidth, measurer, theme.subtitleSize);
  const caption = measureHeading(input.caption, captionWidth, measurer, theme.captionSize);

  return {
    heading: {
      titleLines: title.lines,
      subtitleLines: subtitle.lines,
      captionLines: caption.lines,
      titleLineHeight: title.lineHeight,
      subtitleLineHeight: subtitle.lineHeight,
      captionLineHeight: caption.lineHeight,
      titleWidth,
      captionWidth,
    },
    extraTopBand:
      Math.max(0, title.lines.length - 1) * title.lineHeight +
      Math.max(0, subtitle.lines.length - 1) * subtitle.lineHeight,
    extraBottomBand: Math.max(0, caption.lines.length - 1) * caption.lineHeight,
  };
}

interface PanelLayoutLabs {
  title: string;
  subtitle: string;
  caption: string;
  heading: SceneHeading;
  xTitle: string;
  yTitle: string;
  topBand: number;
  bottomBand: number;
  axisTitleBand: number;
}

function measureHeading(text: string, width: number, measurer: TextMeasurer, fontSize: number) {
  return {
    lines: text === "" ? [] : wrapTextLines(text, width, measurer, fontSize, true),
    lineHeight: measurer.measureHeight(fontSize),
  };
}

export function resolvePanelLayoutLabs(input: {
  allFrames: readonly LayerFrame[];
  labs: NonNullable<PortableSpec["labs"]>;
  theme: ThemeTokens;
  axisTitleSize: number;
  height: number;
  flip: boolean;
  yTitlePosition: "rotated" | "top";
  measurer: TextMeasurer;
  headingWidths: HeadingWidths;
}): PanelLayoutLabs & { layoutHeight: number } {
  const { allFrames, labs, theme, axisTitleSize, height, flip, yTitlePosition } = input;

  const title = labs.title ?? "";
  const subtitle = labs.subtitle ?? "";
  const caption = labs.caption ?? "";
  const xField = allFrames.find((f) => f.binding.xField !== null)?.binding.xField ?? "";
  const yField =
    allFrames.find((f) => f.binding.yField !== null)?.binding.yField ??
    allFrames.find((f) => f.binding.yStatColumn !== null)?.binding.yStatColumn ??
    "";
  const xTitle = labs.x ?? humanizeFieldTitle(xField);
  const yTitle = labs.y ?? humanizeFieldTitle(yField);
  const headingLayout = layoutPlotHeading({
    title,
    subtitle,
    caption,
    theme,
    measurer: input.measurer,
    widths: input.headingWidths,
  });
  const titleBand = Math.max(TITLE_BAND, theme.titleSize + 7);
  const subtitleBand = Math.max(SUBTITLE_BAND, theme.subtitleSize + 4);
  const captionBand = Math.max(CAPTION_BAND, theme.captionSize + 5);
  const axisTitleBand = Math.max(AXIS_TITLE_BAND, axisTitleSize + 9);
  const vTitle = flip ? xTitle : yTitle;
  const topBand =
    (title === "" ? 0 : titleBand) +
    (subtitle === "" ? 0 : subtitleBand) +
    headingLayout.extraTopBand +
    (vTitle !== "" && yTitlePosition === "top" ? axisTitleBand : 0);
  const bottomBand = (caption === "" ? 0 : captionBand) + headingLayout.extraBottomBand;
  const layoutHeight = Math.max(40, height - topBand - bottomBand);

  return {
    title,
    subtitle,
    caption,
    heading: headingLayout.heading,
    xTitle,
    yTitle,
    topBand,
    bottomBand,
    axisTitleBand,
    layoutHeight,
  };
}
