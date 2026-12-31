import type { RefObject } from "react";
import {
  isContainerWidthProp,
  plotLabel,
  type ResolvedLegendFocusCapability,
} from "@ggts-sh/compose/internal";
import type { PortableSpec } from "@ggts-sh/spec";
import { sceneLabel } from "@ggts-sh/core/internal";
import { type GeometryBatch, type PlotRect, type RenderModel } from "@ggts-sh/core";
import { isPlotReady, type PlotExportInput } from "@ggts-sh/core/dom";
import {
  hasImplicitStepsPreviewLegend,
  type InteractionSource,
  type PresentationAnchor,
  type ZoomDomains,
} from "@ggts-sh/core/interaction";
import { inspectionLabel } from "./plot-accessibility.js";
import type { ResolvedInteractionConfig } from "./interaction.js";
import type { PlotInteractionsState } from "./plot-interactions-state.js";
import type { PlotLegendsState } from "./plot-legends.js";
import type { SurfaceProps } from "./plot-inputs.js";

export type PlotSurfaceState = {
  readonly deferred: boolean;
  readonly ready: boolean;
  readonly props: SurfaceProps;
  readonly config: ResolvedInteractionConfig;
  readonly interactions: PlotInteractionsState;
  readonly legends: PlotLegendsState;
  readonly zoom: ZoomDomains | null;
  readonly onZoom: (domains: ZoomDomains | null, source: InteractionSource) => void;
  readonly root: RefObject<HTMLDivElement | null>;
  readonly capture: RefObject<HTMLDivElement | null>;
  readonly stack: RefObject<HTMLDivElement | null>;
  readonly model: RenderModel | null;
  readonly height: number;
  readonly initialHTML: { readonly __html: string } | undefined;
  readonly selectedAnchors: readonly PresentationAnchor[];
  readonly emphasizedAnchors: readonly PresentationAnchor[];
  readonly rectangles: PlotRect[];
  readonly assembled: PortableSpec | null;
  readonly interactive: boolean;
  readonly plotId: string;
  readonly label: string;
  readonly liveText: string;
  readonly canvasBatches: GeometryBatch[];
};

export function plotExportInput(
  root: HTMLDivElement | null,
  spec: PlotExportInput["spec"] | null,
  model: RenderModel | null,
  rowFilters: PlotExportInput["rowFilters"],
): PlotExportInput {
  if (root === null || spec === null || model === null) {
    throw new Error("Plot export requires a rendered plot.");
  }
  return {
    root,
    spec,
    width: model.scene.width,
    height: model.scene.height,
    prevScales: model.scales.state,
    rowFilters,
  };
}

export function resolveFocusPreviewInspect(input: {
  model: RenderModel | null;
  focusCapability: ResolvedLegendFocusCapability;
  inspectProp: SurfaceProps["inspect"];
  inspectChildren: readonly unknown[];
}): boolean {
  const { configInput, channels } = input.focusCapability;
  const focusEnabled = configInput !== false;
  const previewEnabled =
    focusEnabled && !(typeof configInput === "object" && configInput.preview === false);
  return hasImplicitStepsPreviewLegend(
    focusEnabled,
    previewEnabled,
    input.inspectChildren.length > 0 || input.inspectProp !== undefined,
    input.model?.scene.legends ?? [],
    channels,
  );
}

export function legendInspectionForPreview(
  interactions: PlotInteractionsState,
): PlotInteractionsState["inspection"] {
  return interactions.inspection ?? interactions.previewInspection;
}

export function surfaceInteractive(
  config: ResolvedInteractionConfig,
  focusPreviewInspect: boolean,
): boolean {
  return config.availableTools.length > 0 || focusPreviewInspect;
}

export function resolveSurfaceReady(input: {
  readonly clientFlush: boolean;
  readonly model: RenderModel | null;
  readonly widthProp: SurfaceProps["width"];
  readonly containerPositive: boolean;
  readonly hasCanvas: boolean;
  readonly paintComplete: boolean;
}): boolean {
  if (!input.clientFlush) return false;
  return isPlotReady({
    hasModel: input.model !== null,
    widthMode: isContainerWidthProp(input.widthProp) ? "container" : "fixed",
    containerHasPositiveWidth: input.containerPositive,
    hasCanvas: input.hasCanvas,
    paintComplete: input.paintComplete,
  });
}

export function resolvePlotLabelForModel(
  props: SurfaceProps,
  assembled: PlotSurfaceState["assembled"],
  model: RenderModel | null,
): string {
  return plotLabel({
    ariaLabel: props.ariaLabel,
    labsTitle: assembled?.labs?.title,
    fallbackLabel: model === null ? undefined : sceneLabel(model.scene),
  });
}

export function resolveLiveText(
  announcement: string,
  interactions: PlotSurfaceState["interactions"],
): string {
  if (announcement) return announcement;
  const label = inspectionLabel(interactions.inspection);
  if (label) return label;
  return interactions.selected.length > 0 ? `${interactions.selected.length} selected` : "";
}
