import type { RefObject } from "react";
import type { ResolvedLegendFocusCapability } from "@ggts-sh/compose";
import type { PortableSpec } from "@ggts-sh/spec";
import type { GeometryBatch, PlotRect, RenderModel } from "@ggts-sh/core";
import type { PlotExportInput } from "@ggts-sh/core/dom";
import {
  hasImplicitStepsPreviewLegend,
  type InteractionSource,
  type PresentationAnchor,
  type ZoomDomains,
} from "@ggts-sh/core/interaction";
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
  readonly initialHTML: { readonly __html: string };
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
