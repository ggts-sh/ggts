import type { Scene } from "./scene.js";

/** Measured heading lines shared by every SVG renderer. */
export interface SceneHeading {
  titleLines: readonly string[];
  subtitleLines: readonly string[];
  captionLines: readonly string[];
  titleLineHeight: number;
  subtitleLineHeight: number;
  captionLineHeight: number;
  titleWidth: number;
  captionWidth: number;
}

function linesOrFallback(lines: readonly string[] | undefined, text: string): readonly string[] {
  if (lines !== undefined) return lines;
  return text === "" ? [] : [text];
}

interface HeadingPanelBounds {
  x: number;
  right: number;
  present: boolean;
}

function headingPanelBounds(scene: Scene): HeadingPanelBounds {
  const panel = scene.panels[0];
  if (panel === undefined) return { x: 0, right: 0, present: false };
  const allocation = panel.allocation;
  const x = allocation?.x ?? panel.x;
  return { x, right: x + (allocation?.width ?? panel.width), present: true };
}

function headingCaptionX(scene: Scene, panel: HeadingPanelBounds): number {
  const align = scene.theme.captionAlign;
  if (scene.theme.captionPosition === "panel" && panel.present) {
    return align === "left" ? panel.x : panel.right;
  }
  return align === "left" ? 4 : scene.width - 4;
}

/** Renderer-neutral heading geometry; all positions are plot pixels. */
export function sceneHeadingGeometry(scene: Scene) {
  const { theme } = scene;
  const heading = scene.heading;
  const titleLines = linesOrFallback(heading?.titleLines, scene.title);
  const subtitleLines = linesOrFallback(heading?.subtitleLines, scene.subtitle);
  const captionLines = linesOrFallback(heading?.captionLines, scene.caption);
  const titleLineHeight = heading?.titleLineHeight ?? theme.titleSize * 1.2;
  const subtitleLineHeight = heading?.subtitleLineHeight ?? theme.subtitleSize * 1.2;
  const captionLineHeight = heading?.captionLineHeight ?? theme.captionSize * 1.2;
  const panel = headingPanelBounds(scene);
  const titleX = theme.titlePosition === "plot" || !panel.present ? 4 : panel.x;
  const captionX = headingCaptionX(scene, panel);

  return {
    titleLines,
    subtitleLines,
    captionLines,
    titleLineHeight,
    subtitleLineHeight,
    captionLineHeight,
    titleX,
    titleY: theme.titleSize,
    subtitleY:
      scene.title === ""
        ? theme.subtitleSize
        : theme.titleSize + theme.subtitleSize + 3 + (titleLines.length - 1) * titleLineHeight,
    captionX,
    captionY: scene.height - 4 - (captionLines.length - 1) * captionLineHeight,
    captionAnchor: theme.captionAlign === "left" ? ("start" as const) : ("end" as const),
  };
}
