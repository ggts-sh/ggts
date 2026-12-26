import { useEffect, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { expandBrushRect, rectangle } from "./plot-gesture.js";
import {
  consumeIntervalKeys,
  createSharedKeyTest,
  IMPLICIT_STEPS_INSPECT_CONFIG,
  materializeInspection,
  needsIntervalConsumptionWalk,
  resolvedTarget,
} from "@ggts-sh/core/interaction";
import type { CandidateFacts, CellValue, PlotRect, RenderModel } from "@ggts-sh/core";
import type {
  InteractionSource,
  InteractionTool,
  IntervalSelection,
  PlotInteractionInterval,
  ReadonlyIntervalDomains,
  SemanticMark,
  SourceKeysOf,
} from "@ggts-sh/core/interaction";
import type { PlotInspectionChange, ResolvedInteractionConfig } from "./interaction.js";

export type Point = { x: number; y: number };
export type Inspection = PlotInspectionChange<Record<string, CellValue>, PropertyKey>;
/** All marks with their row keys. The list exists after its first read. Pass the current model. */
export type SemanticMarks = (model: RenderModel) => readonly SemanticMark[];
export type Brush = { start: Point; end: Point; panelId: string; source: InteractionSource };

export const ARROW_DIRECTIONS = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
} as const;

export type PlotInteractionsState = {
  readonly seed: CandidateFacts | null;
  readonly activeTool: InteractionTool;
  /** Last pointer position of the inspection. It does not change while a tooltip is pinned. */
  readonly pointer: Point | null;
  readonly inspection: Inspection | null;
  readonly previewInspection: Inspection | null;
  readonly selected: readonly PropertyKey[];
  readonly intervals: readonly PlotInteractionInterval<PropertyKey>[];
  readonly intervalKeys: readonly PropertyKey[];
  readonly brush: PlotRect | null;
  readonly clearSelection: (source?: InteractionSource) => void;
  readonly clearIntervals: (source?: InteractionSource) => void;
  readonly commitInterval: (event: IntervalSelection, domains: ReadonlyIntervalDomains) => void;
  readonly closeInspection: (source: InteractionSource) => void;
  readonly onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onPointerCancel: () => void;
  readonly onLostPointerCapture: () => void;
  readonly onPointerLeave: () => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  readonly onFocus: () => void;
  readonly onBlur: (event: { readonly relatedTarget: EventTarget | null }) => void;
  readonly onTooltipEnter: () => void;
  readonly onTooltipLeave: () => void;
};

export function consumeModelIntervalKeys(
  model: RenderModel | null,
  intervals: readonly PlotInteractionInterval<PropertyKey>[],
  marks: SemanticMarks,
): readonly PropertyKey[] {
  if (model === null || intervals.length === 0) return [];
  const { panels } = model.viewport;
  return consumeIntervalKeys({
    records: intervals,
    panels,
    candidates: needsIntervalConsumptionWalk(intervals) ? marks(model) : [],
  });
}

export function activeInteractionTool(
  tool: InteractionTool | undefined,
  config: ResolvedInteractionConfig,
  focusPreviewInspect = false,
): InteractionTool {
  if (focusPreviewInspect && tool === "inspect") return "inspect";
  return tool !== undefined && config.availableTools.includes(tool) ? tool : config.initialTool;
}

export function interactionBrushRect(input: {
  model: RenderModel | null;
  value: Brush;
  activeTool: InteractionTool;
  config: ResolvedInteractionConfig;
  flipped: boolean;
}): PlotRect {
  const { model, value, activeTool, config, flipped } = input;
  const rect = rectangle(value.start, value.end);
  const panel = model?.viewport.panel(value.panelId);
  const mode = activeTool === "zoom-area" ? config.zoom?.mode : config.select?.mode;
  if (panel === null || panel === undefined) return rect;
  return expandBrushRect(rect, panel.bounds, mode, flipped);
}

export function clampBrushEndPoint(
  model: RenderModel | null,
  panelId: string,
  point: Point,
): Point {
  const panel = model?.viewport.panel(panelId);
  if (panel === null || panel === undefined) return point;
  return {
    x: Math.max(panel.bounds.x0, Math.min(point.x, panel.bounds.x1)),
    y: Math.max(panel.bounds.y0, Math.min(point.y, panel.bounds.y1)),
  };
}

export function findPinnedCandidate(
  model: RenderModel,
  current: Inspection,
  marks: SemanticMarks,
): CandidateFacts | null {
  const hasKey = createSharedKeyTest(new Set([current.focus.key ?? current.focus.sourceKeys[0]]));
  const mark = marks(model).find(
    (item) => item.layerIndex === current.focus.layerIndex && hasKey(item.keys),
  );
  return mark === undefined ? null : model.candidates.candidate(mark.id);
}

export function locateInteractionPoint(
  model: RenderModel | null,
  event: PointerEvent<HTMLDivElement>,
): Point | null {
  if (model === null) return null;
  return model.viewport.locate(
    event.clientX,
    event.clientY,
    event.currentTarget.getBoundingClientRect(),
  );
}

export function nearestInteractionCandidate(
  model: RenderModel | null,
  point: Point,
  inspect: ResolvedInteractionConfig["inspect"],
) {
  return (
    model?.viewport.panelAtOrOnly(point)?.nearest(point, {
      mode: inspect?.mode ?? "auto",
      maxDistance: inspect?.maxDistance ?? 24,
      ...(inspect?.unboundedAutoX === true && { unboundedAutoX: true }),
    }) ?? null
  );
}

export function useFocusPreviewInspection(input: {
  model: RenderModel | null;
  config: ResolvedInteractionConfig;
  focusPreviewInspect: boolean;
  keyForRow: (index: number) => PropertyKey | null;
  sourceKeysOf: SourceKeysOf<PropertyKey>;
}): {
  readonly previewInspection: Inspection | null;
  readonly updatePreviewInspection: (point: Point, source: InteractionSource) => void;
  readonly previewCandidateInspection: (
    candidate: CandidateFacts,
    source: InteractionSource,
  ) => void;
  readonly clearPreviewInspection: () => void;
} {
  const { model, config, focusPreviewInspect, keyForRow, sourceKeysOf } = input;
  const inspect =
    config.inspect === null && focusPreviewInspect ? IMPLICIT_STEPS_INSPECT_CONFIG : null;
  const [previewInspection, setPreviewInspection] = useState<Inspection | null>(null);
  useEffect(() => {
    setPreviewInspection(null);
  }, [model, config.inspect, focusPreviewInspect]);
  return {
    previewInspection,
    updatePreviewInspection: (point, source) => {
      setPreviewInspection(
        previewInspectionForPoint({ model, point, source, inspect, keyForRow, sourceKeysOf }),
      );
    },
    previewCandidateInspection: (candidate, source) => {
      setPreviewInspection(
        previewInspectionForCandidate({
          model,
          candidate,
          source,
          inspect,
          keyForRow,
          sourceKeysOf,
        }),
      );
    },
    clearPreviewInspection: () => {
      setPreviewInspection(null);
    },
  };
}

function previewInspectionForCandidate(input: {
  model: RenderModel | null;
  candidate: CandidateFacts;
  source: InteractionSource;
  inspect: ResolvedInteractionConfig["inspect"];
  keyForRow: (index: number) => PropertyKey | null;
  sourceKeysOf: SourceKeysOf<PropertyKey>;
}): Inspection | null {
  const { model, candidate, source, inspect, keyForRow, sourceKeysOf } = input;
  if (model === null || inspect === null) return null;
  const target = resolvedTarget(model, candidate, "exact");
  if (target === null) return null;
  return materializeInspection(
    { model, seed: candidate, mode: "exact", state: "transient", source },
    target,
    "transient",
    keyForRow,
    sourceKeysOf,
  );
}

function previewInspectionForPoint(input: {
  model: RenderModel | null;
  point: Point;
  source: InteractionSource;
  inspect: ResolvedInteractionConfig["inspect"];
  keyForRow: (index: number) => PropertyKey | null;
  sourceKeysOf: SourceKeysOf<PropertyKey>;
}): Inspection | null {
  const { model, point, source, inspect, keyForRow, sourceKeysOf } = input;
  if (model === null || inspect === null) return null;
  const candidate =
    model.viewport.panelAtOrOnly(point)?.nearest(point, {
      mode: inspect.mode,
      maxDistance: inspect.maxDistance ?? 24,
    }) ?? null;
  if (candidate === null) return null;
  return previewInspectionForCandidate({
    model,
    candidate,
    source,
    inspect,
    keyForRow,
    sourceKeysOf,
  });
}
