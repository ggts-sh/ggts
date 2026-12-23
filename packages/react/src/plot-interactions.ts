import { sourceOf, semanticDomainsForRect, moveKeyboardPoint } from "./plot-gesture.js";
import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, RefObject } from "react";
import {
  buildIntervalSelectionFromScene,
  buildPointSelectionEvent,
  consumeIntervalKeys,
  createSharedKeyTest,
  intervalQuerySceneFromModel,
  materializeInspection,
  nextLocalIntervalRecords,
  nextPointSelectionKeys,
  resolveBrushZoomDomains,
  resolvedTarget,
  uniqueKeysFromRowIndexes,
} from "@ggts-sh/core/interaction";
import type { CandidateFacts, PlotRect, RenderModel } from "@ggts-sh/core";
import type {
  InteractionSource,
  IntervalSelection,
  PlotInteractionInterval,
  PlotInteractionScope,
  ReadonlyIntervalDomains,
  SourceKeysOf,
  ZoomDomains,
} from "@ggts-sh/core/interaction";
import type { GGPlotProps } from "./plot-props.js";
import type { ResolvedInteractionConfig } from "./interaction.js";
import {
  ARROW_DIRECTIONS,
  activeInteractionTool,
  interactionBrushRect,
  locateInteractionPoint,
  nearestInteractionCandidate,
  useFocusPreviewInspection,
  type Brush,
  type Inspection,
  type PlotInteractionsState,
  type Point,
  type SemanticMarks,
} from "./plot-interactions-state.js";
export type { PlotInteractionsState } from "./plot-interactions-state.js";
export function usePlotInteractions(input: {
  flipped: boolean;
  model: RenderModel | null;
  config: ResolvedInteractionConfig;
  props: GGPlotProps;
  scope: PlotInteractionScope;
  capture: RefObject<HTMLDivElement | null>;
  keyForRow: (index: number) => PropertyKey | null;
  sourceKeysOf: SourceKeysOf<PropertyKey>;
  marks: SemanticMarks;
  zoom: ZoomDomains | null;
  onZoom: (domains: ZoomDomains | null, source: InteractionSource) => void;
  deferred: boolean;
  focusPreviewInspect: boolean;
}): PlotInteractionsState {
  const { model, config, props, scope, capture, keyForRow, sourceKeysOf, marks } = input;
  const activeTool = activeInteractionTool(props.tool, config);
  const { previewInspection, updatePreviewInspection, clearPreviewInspection } =
    useFocusPreviewInspection({
      model,
      config,
      focusPreviewInspect: input.focusPreviewInspect,
      keyForRow,
      sourceKeysOf,
    });
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const inspectionRef = useRef(inspection);
  inspectionRef.current = inspection;
  const seedId = useRef<number | null>(null);
  const [localSelection, setLocalSelection] = useState<readonly PropertyKey[]>([]);
  const [localIntervals, setLocalIntervals] = useState<
    readonly PlotInteractionInterval<PropertyKey>[]
  >([]);
  const [brush, setBrush] = useState<Brush | null>(null);
  const brushRef = useRef<Brush | null>(brush);
  brushRef.current = brush;
  const origin = useRef<Brush | null>(null);
  const keyboardPoint = useRef<Point | null>(null);
  const pointer = useRef<Point | null>(null);
  const tooltipHovered = useRef(false);
  const restoringFocus = useRef(false);
  const selected = input.deferred
    ? localSelection
    : (props.interaction?.selected(scope) ?? localSelection);
  // The controller returns a new array for each call, so read it again only after a change.
  const interaction = input.deferred ? undefined : props.interaction;
  const intervals = useMemo(
    () => interaction?.intervals(scope) ?? localIntervals,
    [interaction, interaction?.revision, scope, localIntervals],
  );
  const intervalKeys = useMemo(() => {
    if (model === null || intervals.length === 0) return [];
    const { panels } = model.viewport;
    return consumeIntervalKeys({ records: intervals, panels, candidates: marks(model) });
  }, [model === null, intervals, marks]);

  const publishInspection = (next: Inspection | null, source: InteractionSource) => {
    inspectionRef.current = next;
    setInspection(next);
    const event = next ?? { type: "inspect" as const, phase: "clear" as const, source };
    props.oninspect?.(event);
    props.oninteraction?.(event);
  };
  const closeInspection = (source: InteractionSource) => {
    if (inspectionRef.current === null) return;
    publishInspection(null, source);
    if (source === "keyboard") {
      restoringFocus.current = true;
      capture.current?.focus();
      restoringFocus.current = false;
    }
  };
  const inspectCandidate = (
    candidate: CandidateFacts,
    source: InteractionSource,
    pinned = false,
  ) => {
    if (model === null || config.inspect === null) return;
    const mode = config.inspect.mode === "auto" ? candidate.autoMode : config.inspect.mode;
    const target = resolvedTarget(model, candidate, mode);
    if (target === null) {
      closeInspection(source);
      return;
    }
    seedId.current = candidate.id;
    const next = materializeInspection(
      { model, seed: candidate, mode, state: pinned ? "pinned" : "transient", source },
      target,
      pinned ? "complete" : "transient",
      keyForRow,
      sourceKeysOf,
    );
    publishInspection(next, source);
  };
  const selectCandidate = (candidate: CandidateFacts, source: InteractionSource) => {
    if (model === null || config.select?.type !== "point") return;
    const rows = new Set(model.lineage.keys(candidate.lineage));
    if (candidate.rowIndex !== null) rows.add(candidate.rowIndex);
    const keys = uniqueKeysFromRowIndexes(rows, keyForRow);
    const next = nextPointSelectionKeys(selected, keys, config.select.multiple);
    setLocalSelection(next);
    props.interaction?.setSelection(next, { scope, source });
    const event = buildPointSelectionEvent(next, source);
    props.onselect?.(event);
    props.oninteraction?.(event);
  };
  const clearSelection = (source: InteractionSource = "programmatic") => {
    if (selected.length === 0) return;
    setLocalSelection([]);
    props.interaction?.clearSelection({ scope, source });
    const event = {
      type: "select" as const,
      phase: "clear" as const,
      mode: "point" as const,
      keys: [],
      source,
    };
    props.onselect?.(event);
    props.oninteraction?.(event);
  };
  const commitInterval = (event: IntervalSelection, domains: ReadonlyIntervalDomains) => {
    props.onselect?.(event);
    props.oninteraction?.(event);
    if (
      config.select?.persistent !== true ||
      event.panelId === null ||
      (domains.x === undefined && domains.y === undefined)
    )
      return;
    const record = {
      panelId: event.panelId,
      preset: config.select.preset,
      domains,
      keys: event.keys,
    };
    setLocalIntervals((current) => nextLocalIntervalRecords(current, record));
    props.interaction?.setInterval(record, { scope, source: event.source });
  };
  const clearIntervals = (source: InteractionSource = "programmatic") => {
    if (intervals.length === 0) return;
    setLocalIntervals([]);
    props.interaction?.clearIntervals({ scope, source });
    const event: IntervalSelection = {
      type: "select",
      phase: "clear",
      mode: config.select?.mode ?? "xy",
      panelId: null,
      domain: {},
      pixels: { x0: 0, y0: 0, x1: 0, y1: 0 },
      keys: [],
      lineageCount: 0,
      source,
    };
    props.onselect?.(event);
    props.oninteraction?.(event);
  };
  const brushRect = (value: Brush): PlotRect =>
    interactionBrushRect({ model, value, activeTool, config, flipped: input.flipped });
  const publishBrush = (value: Brush, phase: "start" | "change") => {
    if (model === null || activeTool !== "select-area" || config.select?.type !== "interval")
      return;
    // A large selection is slow to collect, so do it only for a listener.
    if (props.onselect === undefined && props.oninteraction === undefined) return;
    const event = buildIntervalSelectionFromScene({
      phase,
      mode: config.select.mode,
      source: value.source,
      pixels: brushRect(value),
      scene: intervalQuerySceneFromModel(model),
      panelId: value.panelId,
      keyForRow,
    });
    props.onselect?.(event);
    props.oninteraction?.(event);
  };
  const finishBrush = (value: Brush) => {
    if (model === null) return;
    const rect = brushRect(value);
    const panel = model.viewport.panel(value.panelId);
    if (panel === null) return;
    if (activeTool === "zoom-area" && config.zoom !== null) {
      const domains = resolveBrushZoomDomains(rect, panel, config.zoom.mode, input.zoom);
      if (domains !== null) input.onZoom(domains, value.source);
    } else if (activeTool === "select-area" && config.select?.type === "interval") {
      const event = buildIntervalSelectionFromScene({
        phase: "end",
        mode: config.select.mode,
        source: value.source,
        pixels: rect,
        scene: intervalQuerySceneFromModel(model),
        panelId: value.panelId,
        keyForRow,
      });
      commitInterval(event, semanticDomainsForRect(model, value.panelId, rect, config.select.mode));
    }
  };
  const locate = (event: PointerEvent<HTMLDivElement>): Point | null =>
    locateInteractionPoint(model, event);
  const hit = (point: Point, inspect = config.inspect) =>
    nearestInteractionCandidate(model, point, inspect);
  const area = activeTool === "select-area" || activeTool === "zoom-area";
  const cancelBrush = () => {
    origin.current = null;
    brushRef.current = null;
    setBrush(null);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (!event.isPrimary && event.pointerId !== 0)) return;
    const point = locate(event);
    const panel = point === null ? null : model?.viewport.panelAtOrOnly(point);
    if (point === null || panel === null || panel === undefined) return;
    origin.current = { start: point, end: point, panelId: panel.id, source: sourceOf(event) };
    if (area) {
      event.preventDefault();
      closeInspection(sourceOf(event));
      if (event.nativeEvent.isTrusted) event.currentTarget.setPointerCapture?.(event.pointerId);
      setBrush(origin.current);
      brushRef.current = origin.current;
      publishBrush(origin.current, "start");
    }
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary && event.pointerId !== 0) return;
    const point = locate(event);
    if (point === null) return;
    if (area && origin.current !== null) {
      const panel = model?.viewport.panel(origin.current.panelId);
      const end =
        panel === null || panel === undefined
          ? point
          : {
              x: Math.max(panel.bounds.x0, Math.min(point.x, panel.bounds.x1)),
              y: Math.max(panel.bounds.y0, Math.min(point.y, panel.bounds.y1)),
            };
      const next = { ...origin.current, end };
      brushRef.current = next;
      setBrush(next);
      publishBrush(next, "change");
      return;
    }
    if (event.pointerType === "touch") return;
    const source = sourceOf(event);
    if (config.inspect !== null) {
      if (inspectionRef.current?.state === "pinned") return;
      pointer.current = point;
      const candidate = hit(point);
      if (candidate === null) closeInspection(source);
      else inspectCandidate(candidate, source);
      return;
    }
    updatePreviewInspection(point, source);
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const point = locate(event);
    if (point === null) return;
    const start = origin.current;
    origin.current = null;
    if (
      area &&
      start !== null &&
      Math.hypot(point.x - start.start.x, point.y - start.start.y) >= 4
    ) {
      finishBrush({ ...start, end: point });
      cancelBrush();
      return;
    }
    cancelBrush();
    const candidate = hit(point);
    if (candidate === null) {
      closeInspection(sourceOf(event));
      return;
    }
    if (activeTool === "point") selectCandidate(candidate, sourceOf(event));
    else if (activeTool === "inspect" && config.inspect !== null) {
      pointer.current = point;
      const source = sourceOf(event);
      const touch = source === "touch";
      const wasPinned = inspectionRef.current?.state === "pinned";
      // Bars fill the panel, so a tap on empty space cannot close their card.
      if (touch && wasPinned && candidate.id === seedId.current) closeInspection(source);
      else inspectCandidate(candidate, source, config.inspect.pin && (touch || !wasPinned));
    }
  };
  const navigate = (
    direction: "next" | "previous" | "first" | "last" | "left" | "right" | "up" | "down",
    step = 1,
  ) => {
    if (model === null) return;
    const id = model.candidates.traverse(seedId.current, direction, step);
    const candidate = id === null ? null : model.candidates.candidate(id);
    if (candidate !== null) {
      seedId.current = candidate.id;
      if (config.inspect !== null)
        inspectCandidate(candidate, "keyboard", inspectionRef.current?.state === "pinned");
    }
  };
  const handleAreaKey = (
    event: KeyboardEvent<HTMLDivElement>,
    direction: "left" | "right" | "up" | "down" | undefined,
  ) => {
    if (model !== null) {
      const panel =
        model.viewport.panelAtOrOnly(
          keyboardPoint.current ?? { x: model.scene.width / 2, y: model.scene.height / 2 },
        ) ?? model.viewport.panels[0];
      if (panel === undefined) return false;
      const point = keyboardPoint.current ?? {
        x: (panel.bounds.x0 + panel.bounds.x1) / 2,
        y: (panel.bounds.y0 + panel.bounds.y1) / 2,
      };
      if (direction !== undefined) {
        event.preventDefault();
        const step = event.shiftKey ? 1 : 10;
        const next = moveKeyboardPoint(point, panel.bounds, direction, step);
        keyboardPoint.current = next;
        if (brushRef.current !== null) {
          const value = { ...brushRef.current, end: next };
          brushRef.current = value;
          setBrush(value);
          publishBrush(value, "change");
        }
        return true;
      }
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (brushRef.current === null) {
          const value = {
            start: point,
            end: point,
            panelId: panel.id,
            source: "keyboard" as const,
          };
          brushRef.current = value;
          setBrush(value);
          publishBrush(value, "start");
        } else {
          finishBrush(brushRef.current);
          cancelBrush();
        }
        return true;
      }
    }
    return false;
  };
  const activateKeyboardCandidate = (event: KeyboardEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (seedId.current === null) navigate("first");
    const candidate = seedId.current === null ? null : model?.candidates.candidate(seedId.current);
    if (candidate === null || candidate === undefined) return;
    if (activeTool === "point") selectCandidate(candidate, "keyboard");
    else if (config.inspect?.pin === true)
      inspectCandidate(candidate, "keyboard", inspectionRef.current?.state !== "pinned");
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      cancelBrush();
      closeInspection("keyboard");
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      if (activeTool === "select-area") {
        event.preventDefault();
        clearIntervals("keyboard");
      } else if (activeTool === "point") {
        event.preventDefault();
        clearSelection("keyboard");
      }
      return;
    }
    const direction = ARROW_DIRECTIONS[event.key as keyof typeof ARROW_DIRECTIONS];
    if (area && handleAreaKey(event, direction)) return;
    if (direction !== undefined) {
      event.preventDefault();
      navigate(direction);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      navigate(event.key === "Home" ? "first" : "last");
    } else if (event.key === "PageDown" || event.key === "PageUp") {
      event.preventDefault();
      navigate(event.key === "PageDown" ? "next" : "previous", 10);
    } else if (event.key === "Enter" || event.key === " ") activateKeyboardCandidate(event);
  };
  useEffect(() => {
    cancelBrush();
  }, [activeTool]);
  useEffect(() => {
    if (!input.deferred && config.inspect === null) closeInspection("programmatic");
  }, [config.inspect, input.deferred]);
  const previousModel = useRef(model);
  useEffect(() => {
    if (input.deferred || previousModel.current === model) return;
    previousModel.current = model;
    cancelBrush();
    const current = inspectionRef.current;
    if (current === null) return;
    if (current.state !== "pinned" || model === null) {
      closeInspection("programmatic");
      return;
    }
    const hasKey = createSharedKeyTest(new Set([current.focus.key ?? current.focus.sourceKeys[0]]));
    const mark = marks(model).find(
      (item) => item.layerIndex === current.focus.layerIndex && hasKey(item.keys),
    );
    const candidate = mark === undefined ? null : model.candidates.candidate(mark.id);
    if (candidate === null) closeInspection("programmatic");
    else inspectCandidate(candidate, "programmatic", true);
  }, [model, input.deferred]);

  return {
    seed: seedId.current === null ? null : (model?.candidates.candidate(seedId.current) ?? null),
    activeTool,
    pointer: pointer.current,
    inspection,
    previewInspection,
    selected,
    intervals,
    intervalKeys,
    brush: brush === null ? null : brushRect(brush),
    clearSelection,
    clearIntervals,
    commitInterval,
    closeInspection,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: cancelBrush,
    onLostPointerCapture: cancelBrush,
    onPointerLeave(this: void) {
      clearPreviewInspection();
      if (origin.current === null && inspectionRef.current?.state !== "pinned")
        queueMicrotask(() => {
          if (!tooltipHovered.current) closeInspection("pointer");
        });
    },
    onKeyDown,
    onFocus(this: void) {
      if (!restoringFocus.current && inspectionRef.current === null) navigate("first");
    },
    onBlur(this: void, event: { relatedTarget: EventTarget | null }) {
      if (
        event.relatedTarget instanceof Node &&
        capture.current?.parentElement?.contains(event.relatedTarget) === true
      )
        return;
      if (inspectionRef.current?.state !== "pinned") closeInspection("keyboard");
      cancelBrush();
    },
    onTooltipEnter(this: void) {
      tooltipHovered.current = true;
    },
    onTooltipLeave(this: void) {
      tooltipHovered.current = false;
      if (inspectionRef.current?.state !== "pinned") closeInspection("pointer");
    },
  };
}
