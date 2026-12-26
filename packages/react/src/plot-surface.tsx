import {
  useContainerWidthObserver,
  usePlotInputs,
  usePlotSemanticKeys,
  useSemanticMarks,
  useInteractionRevision,
  plotOverlayRectangles,
  type SurfaceProps,
} from "./plot-inputs.js";
import { firstCapturedError, useThrowSettledError } from "./render-error.js";
import type { ReactElement } from "react";
import { useCallback, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import { isContainerWidthProp, plotLabel } from "@ggts-sh/compose";
import { sceneLabel } from "@ggts-sh/core";
import {
  activeLegendFilterBindings,
  buildZoomEvent,
  createSourceKeysCache,
  EMPTY_INTERACTION_MASKS,
  filterScopeChannelsByZoomMode,
  presentationFocusFromInspection,
  projectEmphasizedAnchors,
  projectInteractionMasks,
  projectSelectedAnchors,
  resolvePresentationFocusKeys,
  resolveRectFocusPrimitives,
  sanitizePartialZoomDomains,
} from "@ggts-sh/core/interaction";
import type { RenderModel } from "@ggts-sh/core";
import type {
  InteractionSource,
  LegendFilterClause,
  PresentationAnchor,
  ZoomDomains,
} from "@ggts-sh/core/interaction";
import { createPaintLedger, exportPlotPng, exportPlotSvg, isPlotReady } from "@ggts-sh/core/dom";
import type { LiveSvgHandle } from "@ggts-sh/core/svg-live";
import { inspectionLabel } from "./plot-accessibility.js";
import { usePlotDiagnostics } from "./plot-diagnostics.js";
import { usePlotInteractions } from "./plot-interactions.js";
import { useLegendCapabilities, usePlotLegends, useStableKeys } from "./plot-legends.js";
import { EMPTY_FILTERS, resolveEffectiveLegendFilters } from "./plot-legend-filters.js";
import {
  legendInspectionForPreview,
  plotExportInput,
  resolveFocusPreviewInspect,
  surfaceInteractive,
  type PlotSurfaceState,
} from "./plot-surface-state.js";
import { PlotSurfaceView } from "./plot-surface-view.js";
import { usePlotModel } from "./plot-runtime.js";
import { useHostLayoutEffect } from "./host-effect.js";
import { useRegistryCommit, useRegistryRevisions } from "./registry.js";
import {
  destroyAllLives,
  labelStrata,
  renderStackHTML,
  syncStrata,
  useThemeRepaint,
} from "./strata-sync.js";

const EMPTY_LAYERS: Parameters<typeof usePlotSemanticKeys>[0]["layers"] = [];
const NO_ANCHORS: readonly PresentationAnchor[] = [];

function resolveSurfaceReady(input: {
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

function resolvePlotLabelForModel(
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

function resolveLiveText(
  announcement: string,
  interactions: PlotSurfaceState["interactions"],
): string {
  if (announcement) return announcement;
  const label = inspectionLabel(interactions.inspection);
  if (label) return label;
  return interactions.selected.length > 0 ? `${interactions.selected.length} selected` : "";
}

function usePlotSurface(props: SurfaceProps, hasCommittedView: boolean): PlotSurfaceState {
  const { registry } = props;
  useRegistryCommit(registry, props.pass);
  const { revision, layerRevision, deferErrors } = useRegistryRevisions(registry);
  useInteractionRevision(props.interaction);
  const root = useRef<HTMLDivElement | null>(null);
  const capture = useRef<HTMLDivElement | null>(null);
  const stack = useRef<HTMLDivElement | null>(null);
  const lives = useRef(new Map<number, LiveSvgHandle>());
  const paintLedger = useRef(createPaintLedger());
  const plotId = `gg-${useId().replaceAll(/[^a-zA-Z0-9_-]/g, "")}`;
  const [containerSize, setContainerSize] = useState({ width: 0, positive: false });
  const onContainerMeasure = useCallback((width: number, positive: boolean) => {
    setContainerSize((prev) => {
      const nextWidth = positive ? width : prev.width;
      return prev.width === nextWidth && prev.positive === positive
        ? prev
        : { width: nextWidth, positive };
    });
  }, []);
  const [localZoom, setLocalZoom] = useState<ZoomDomains | null>(null);
  const [filters, setFilters] = useState<readonly LegendFilterClause[]>(EMPTY_FILTERS);
  const [, setPaintState] = useState({ runId: -1, count: 0 });
  const [clientFlush, setClientFlush] = useState(false);
  const inputs = usePlotInputs(
    props,
    revision,
    layerRevision,
    containerSize.width,
    localZoom,
    deferErrors,
  );
  const {
    width,
    height,
    assembled,
    inspectChildren,
    config,
    datumKey,
    scope,
    zoom,
    effectiveSpec,
  } = inputs;
  const legendCapabilitiesResult = useLegendCapabilities(
    registry,
    layerRevision,
    props,
    deferErrors,
  );
  const legendCapabilities = legendCapabilitiesResult.value;
  const bindings = useMemo(
    () => (effectiveSpec === null ? null : activeLegendFilterBindings(effectiveSpec)),
    [effectiveSpec],
  );
  const effectiveFilters = useMemo(
    () =>
      resolveEffectiveLegendFilters({
        filters,
        capability: legendCapabilities.filter,
        bindings,
      }),
    [filters, legendCapabilities.filter, bindings],
  );
  const runtime = usePlotModel({
    stale: () => registry.getLayerSnapshot() !== layerRevision,
    deferErrors,
    plot: inputs.plot,
    zoomedPlot: inputs.zoomedPlot,
    look: inputs.look,
    width,
    height,
    rowFilters: effectiveFilters,
  });
  const { model, strata } = runtime;
  const label = resolvePlotLabelForModel(props, assembled, model);
  const hasLegendIntent = inputs.error === null && legendCapabilities.focus.configInput !== false;
  const { resolution: keyResolutionResult, marks } = usePlotSemanticKeys({
    enabled: config.interactive || props.interaction !== undefined || hasLegendIntent,
    deferErrors,
    model,
    prepared: runtime.prepared,
    rows: inputs.rows,
    layers: inputs.plot?.layers ?? EMPTY_LAYERS,
    datumKey,
  });
  const keyResolution = keyResolutionResult.value;
  const deferredError = firstCapturedError(
    inputs.error,
    legendCapabilitiesResult.error,
    runtime.error,
    keyResolutionResult.error,
  );
  const keyForRow = useCallback(
    (index: number) => keyResolution.keys.get(index) ?? null,
    [keyResolution],
  );
  const onZoom = (domains: ZoomDomains | null, source: InteractionSource) => {
    const next = domains === null ? null : sanitizePartialZoomDomains(domains, model?.scales, zoom);
    if (domains !== null && next === null) return;
    setLocalZoom(next);
    const zoomScope = filterScopeChannelsByZoomMode(scope, config.zoom?.mode ?? null);
    if (next === null) props.interaction?.resetZoom({ scope: zoomScope, source });
    else props.interaction?.setZoom(next, { scope: zoomScope, source });
    const event = buildZoomEvent(next, source);
    props.onzoom?.(event);
    props.oninteraction?.(event);
  };
  const sourceKeysOf = useMemo(() => createSourceKeysCache(keyForRow), [keyForRow]);
  const semanticMarks = useSemanticMarks(marks, sourceKeysOf);
  const focusPreviewInspect = useMemo(
    () =>
      resolveFocusPreviewInspect({
        model,
        focusCapability: legendCapabilities.focus,
        inspectProp: props.inspect,
        inspectChildren,
      }),
    [model, legendCapabilities.focus, props.inspect, inspectChildren],
  );
  const interactions = usePlotInteractions({
    flipped: assembled?.coord?.type === "flip",
    model,
    config,
    props,
    scope,
    capture,
    keyForRow,
    sourceKeysOf,
    marks: semanticMarks,
    zoom,
    onZoom,
    deferred: deferredError !== null,
    focusPreviewInspect,
  });
  const legends = usePlotLegends({
    model,
    marksEpoch: marks,
    prepared: runtime.prepared,
    effectiveSpec,
    bindings,
    capability: legendCapabilities,
    root,
    props,
    scope,
    keyForRow,
    filters,
    setFilters,
    inspection: legendInspectionForPreview(interactions),
    selected: interactions.selected,
    deferred: deferredError !== null,
    isStale: () => registry.getLayerSnapshot() !== layerRevision,
  });
  const deferred = deferredError !== null;
  useThrowSettledError(registry, revision, deferredError);
  // Stabilize equal emphasis arrays so inline-identity rerenders do not rebuild Sets or masks (#1919).
  const emphasisKeys = useStableKeys(legends.emphasis);
  const emphasisKeySet = useMemo(
    () => (emphasisKeys.length > 0 ? new Set(emphasisKeys) : undefined),
    [emphasisKeys],
  );
  const muteSiblingsOnInspect = config.inspect?.muteSiblings === true;
  const focusActive = muteSiblingsOnInspect || emphasisKeys.length > 0;
  const inspectionFocus = useMemo(
    () =>
      focusActive
        ? presentationFocusFromInspection(interactions.inspection, interactions.seed)
        : null,
    [focusActive, interactions.inspection, interactions.seed],
  );
  const presentationFocusKeys = useMemo(
    () =>
      resolvePresentationFocusKeys({
        emphasisKeys,
        ...(emphasisKeySet !== undefined && { emphasisKeySet }),
        inspectionFocus,
        muteSiblingsOnInspect,
      }),
    [emphasisKeys, emphasisKeySet, inspectionFocus, muteSiblingsOnInspect],
  );
  const rectPrimitives = useMemo(
    () =>
      resolveRectFocusPrimitives({
        emphasisKeyCount: emphasisKeys.length,
        muteSiblingsOnInspect,
        inspectionFocus,
      }),
    [emphasisKeys.length, muteSiblingsOnInspect, inspectionFocus],
  );
  const selectedAnchors = useMemo(
    () =>
      model === null ||
      (interactions.selected.length === 0 && interactions.intervalKeys.length === 0)
        ? NO_ANCHORS
        : projectSelectedAnchors(
            model.scene,
            semanticMarks(model),
            interactions.selected,
            interactions.intervalKeys,
          ),
    [model, semanticMarks, interactions.selected, interactions.intervalKeys],
  );
  const emphasizedAnchors = useMemo(
    () =>
      model === null || emphasisKeys.length === 0
        ? NO_ANCHORS
        : projectEmphasizedAnchors(model.scene, semanticMarks(model), emphasisKeys),
    [model, semanticMarks, emphasisKeys],
  );
  const baseEmphasis = useMemo(
    () => (emphasisKeySet === undefined ? undefined : { keys: emphasisKeys, set: emphasisKeySet }),
    [emphasisKeys, emphasisKeySet],
  );
  const masks = useMemo(
    () =>
      model === null || (presentationFocusKeys.length === 0 && rectPrimitives === null)
        ? EMPTY_INTERACTION_MASKS
        : projectInteractionMasks(
            model.scene.batches,
            semanticMarks(model),
            presentationFocusKeys,
            rectPrimitives,
            baseEmphasis,
          ),
    [model === null, semanticMarks, presentationFocusKeys, rectPrimitives, baseEmphasis],
  );
  // Server render and hydration only. On a client mount the layout effect paints before the browser does.
  const firstMarkup = useRef<string | null>(null);
  if (firstMarkup.current === null && !deferErrors && model !== null)
    firstMarkup.current = renderStackHTML(model.scene, strata, plotId, label);
  const initialHTML = useMemo(() => ({ __html: firstMarkup.current ?? "" }), [firstMarkup.current]);
  const lastPainted = useRef<RenderModel | null>(null);
  const repaint = useRef(() => {});
  const callbacks = useRef(props);
  callbacks.current = props;
  useContainerWidthObserver(root, props.width, !deferred || hasCommittedView, onContainerMeasure);
  useHostLayoutEffect(() => {
    const element = stack.current;
    if (element === null || deferred) return () => {};
    // A layer committed new props after this render read them: the rerender it scheduled paints.
    if (registry.getLayerSnapshot() !== layerRevision) return () => {};
    if (model === null) {
      destroyAllLives(lives.current);
      element.replaceChildren();
      return () => {};
    }
    const paint = (changedTheme = false) => {
      const ledger = paintLedger.current;
      const beforeRun = ledger.paintedRunId;
      const beforeCount = ledger.paintedCount;
      const complete = syncStrata(
        element,
        model.scene,
        strata,
        lives.current,
        plotId,
        label,
        masks,
        changedTheme,
        (stratumKey) => {
          ledger.notify(model.runId, stratumKey);
        },
      );
      setClientFlush(true);
      if (ledger.paintedRunId !== beforeRun || ledger.paintedCount !== beforeCount) {
        setPaintState({ runId: ledger.paintedRunId, count: ledger.paintedCount });
      }
      if (complete && lastPainted.current !== model) {
        lastPainted.current = model;
        if (effectiveSpec !== null) callbacks.current.onrender?.(model, effectiveSpec);
      }
    };
    paint();
    repaint.current = () => {
      paint(true);
    };
    return () => {};
  }, [model, strata, plotId, masks, effectiveSpec, registry, layerRevision, deferred]);
  const canvasCount = strata.filter((stratum) => stratum.backend === "canvas").length;
  const hasCanvas = canvasCount > 0;
  useThemeRepaint(root, !deferred && hasCanvas, repaint);
  useHostLayoutEffect(() => {
    if (stack.current !== null && !deferred) labelStrata(stack.current, lives.current, label);
  }, [label, deferred]);
  useHostLayoutEffect(
    () => () => {
      destroyAllLives(lives.current);
      lastPainted.current = null;
    },
    [],
  );
  usePlotDiagnostics({
    props,
    registry,
    revision,
    deferred,
    assembled,
    model,
    config,
    keyResolution,
    legendDiagnostics: legends.diagnostics,
    inspectRequested: inputs.inspectRequested,
    inspectChildCount: inspectChildren.length,
    droppedPropIdentity: inputs.droppedPropIdentity,
    focusPreviewInspect,
    prepared: runtime.prepared,
  });
  useImperativeHandle(props.plotRef, () => ({
    resetScales() {
      runtime.resetScales();
      setLocalZoom(null);
      const zoomScope = filterScopeChannelsByZoomMode(scope, config.zoom?.mode ?? null);
      props.interaction?.resetZoom({ scope: zoomScope, source: "programmatic" });
    },
    setZoom(domains) {
      onZoom({ ...zoom, ...domains }, "programmatic");
    },
    exportSvg(options) {
      return exportPlotSvg(
        plotExportInput(root.current, effectiveSpec, model, effectiveFilters),
        options,
      );
    },
    exportPng(options) {
      return exportPlotPng(
        plotExportInput(root.current, effectiveSpec, model, effectiveFilters),
        options,
      );
    },
  }));
  const canvasBatches = useMemo(
    () =>
      strata
        .filter((stratum) => stratum.backend === "canvas")
        .flatMap((stratum) => stratum.batches),
    [strata],
  );
  const liveText = resolveLiveText(legends.announcement, interactions);
  const interactive = surfaceInteractive(config, focusPreviewInspect);
  const rectangles = plotOverlayRectangles(model, interactions.intervals, interactions.brush);
  const ready = resolveSurfaceReady({
    clientFlush,
    model,
    widthProp: props.width,
    containerPositive: containerSize.positive,
    hasCanvas,
    paintComplete: model !== null && paintLedger.current.isComplete(model.runId, canvasCount),
  });
  return {
    deferred,
    ready,
    props,
    config,
    interactions,
    legends,
    zoom,
    onZoom,
    root,
    capture,
    stack,
    model,
    height,
    initialHTML,
    selectedAnchors,
    emphasizedAnchors,
    rectangles,
    assembled,
    interactive,
    plotId,
    label,
    liveText,
    canvasBatches,
  };
}

export function PlotSurface(props: SurfaceProps) {
  const lastView = useRef<ReactElement | null>(null);
  props.registry.beginRead(props.pass);
  try {
    const state = usePlotSurface(props, lastView.current !== null);
    const view = state.deferred ? lastView.current : <PlotSurfaceView state={state} />;
    useHostLayoutEffect(() => {
      if (!state.deferred) lastView.current = view;
    });
    useHostLayoutEffect(
      () => () => {
        lastView.current = null;
      },
      [],
    );
    return view;
  } finally {
    props.registry.endRead();
  }
}
