import {
  hasPlotLegendIntent,
  isPlotReady,
  useContainerWidthObserver,
  usePlotInputs,
  usePlotSemanticKeys,
  useInteractionRevision,
  plotOverlayRectangles,
  plotLabel,
  inspectionKeys,
  type SurfaceProps,
} from "./plot-inputs.js";
import { firstCapturedError, useThrowSettledError } from "./render-error.js";
import type { ReactElement } from "react";
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { collectCompositionDiagnostics } from "@ggts-sh/compose";
import { buildInteractionMasks, collectInspectIntentDiagnostics } from "@ggts-sh/core";
import {
  buildZoomEvent,
  filterScopeChannelsByZoomMode,
  INTERACTION_DIAGNOSTIC_CATALOG,
  iterateCandidates,
  sameOrderedPropertyKeys,
  sanitizePartialZoomDomains,
  themeTokensToCssVars,
  createSourceKeysCache,
} from "@ggts-sh/core/interaction";
import type { BatchInteractionMask, RenderModel } from "@ggts-sh/core";
import type { InteractionSource, LegendFilterClause, ZoomDomains } from "@ggts-sh/core/interaction";
import { exportPlotPng, exportPlotSvg } from "@ggts-sh/core/dom";
import type { PlotExportInput } from "@ggts-sh/core/dom";
import type { LiveSvgHandle } from "@ggts-sh/core/svg-live";
import {
  CanvasAccessibility,
  InspectTooltip,
  inspectionLabel,
  tooltipOptions,
  visuallyHidden,
} from "./plot-accessibility.js";
import { PlotOverlay } from "./plot-overlay.js";
import { ReactLegendChrome } from "./plot-legend-chrome.js";
import { usePlotInteractions } from "./plot-interactions.js";
import { usePlotLegends } from "./plot-legends.js";
import {
  legendInspectionForPreview,
  resolveFocusPreviewInspect,
  surfaceInteractive,
  type PlotSurfaceState,
} from "./plot-surface-state.js";
import { usePlotModel } from "./plot-runtime.js";
import { useHostLayoutEffect } from "./host-effect.js";
import { useRegistryCommit } from "./registry.js";
import { destroyAllLives, renderStackHTML, syncStrata } from "./strata-sync.js";

const EMPTY_FILTERS: readonly LegendFilterClause[] = [];
const NO_MASKS: readonly (BatchInteractionMask | null)[] = [];

function plotExportInput(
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

function usePlotSurface(props: SurfaceProps, hasCommittedView: boolean): PlotSurfaceState {
  const { registry } = props;
  useRegistryCommit(registry, props.pass);
  let serverSnapshot = false;
  const revision = useSyncExternalStore(registry.subscribe, registry.getSnapshot, () => {
    serverSnapshot = true;
    return registry.getSnapshot();
  });
  const deferErrors = !serverSnapshot && typeof window !== "undefined";
  useInteractionRevision(props.interaction);
  const root = useRef<HTMLDivElement | null>(null);
  const capture = useRef<HTMLDivElement | null>(null);
  const stack = useRef<HTMLDivElement | null>(null);
  const lives = useRef(new Map<number, LiveSvgHandle>());
  const plotId = `gg-${useId().replaceAll(/[^a-zA-Z0-9_-]/g, "")}`;
  const [containerWidth, setContainerWidth] = useState(0);
  const [localZoom, setLocalZoom] = useState<ZoomDomains | null>(null);
  const [filters, setFilters] = useState<readonly LegendFilterClause[]>(EMPTY_FILTERS);
  const [paintedModel, setPaintedModel] = useState<RenderModel | null>(null);
  const inputs = usePlotInputs(props, revision, containerWidth, localZoom, deferErrors);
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
  const runtime = usePlotModel({
    stale: () => registry.getSnapshot() !== revision,
    deferErrors,
    spec: effectiveSpec,
    baselineSpec: zoom === null ? null : assembled,
    width,
    height,
    rowFilters: filters,
  });
  const { model, strata } = runtime;
  const label = plotLabel(props, model);
  const rowIdentity = props.data ?? props.spec?.data;
  const priorKeys = useMemo(() => new Map<string, PropertyKey>(), [rowIdentity, datumKey]);
  const hasLegendIntent = inputs.error === null && hasPlotLegendIntent(registry, props);
  const keyResolutionResult = usePlotSemanticKeys({
    enabled: config.interactive || props.interaction !== undefined || hasLegendIntent,
    deferErrors,
    model,
    layers: assembled?.layers ?? [],
    datumKey,
    priorKeys,
  });
  const keyResolution = keyResolutionResult.value;
  const preLegendError = firstCapturedError(inputs.error, runtime.error, keyResolutionResult.error);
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
  const semanticCandidates = useMemo(() => {
    if (
      model === null ||
      (!config.interactive && !hasLegendIntent && props.interaction === undefined)
    )
      return [];
    return [...iterateCandidates(model.candidates)].map((candidate) => ({
      ...candidate,
      keys: sourceKeysOf(model.lineage.keys(candidate.lineage)),
    }));
  }, [model, sourceKeysOf, config.interactive, hasLegendIntent, props.interaction]);
  const focusPreviewInspect = useMemo(
    () =>
      resolveFocusPreviewInspect({
        model,
        registry,
        legendFocus: props.legendFocus,
        inspectProp: props.inspect,
        inspectChildren,
      }),
    [model, registry, revision, props.legendFocus, props.inspect, inspectChildren],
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
    candidates: semanticCandidates,
    zoom,
    onZoom,
    deferred: preLegendError !== null,
    focusPreviewInspect,
  });
  const inspectedKeys = inspectionKeys(config, interactions);
  const legends = usePlotLegends({
    model,
    registry,
    revision,
    props,
    scope,
    keyForRow,
    filters,
    setFilters,
    inspection: legendInspectionForPreview(interactions),
    deferErrors,
    deferred: preLegendError !== null,
  });
  const deferredError = firstCapturedError(preLegendError, legends.error);
  const deferred = deferredError !== null;
  useThrowSettledError(registry, revision, deferredError);
  // Memoized so a pointer move does not copy and compare every selected key (#1919).
  const focusKeys = useMemo(
    () => [
      ...legends.emphasis,
      ...interactions.selected,
      ...interactions.intervalKeys,
      ...inspectedKeys,
    ],
    [legends.emphasis, interactions.selected, interactions.intervalKeys, inspectedKeys],
  );
  const focusToken = useRef<readonly PropertyKey[]>(focusKeys);
  if (focusToken.current !== focusKeys && !sameOrderedPropertyKeys(focusToken.current, focusKeys))
    focusToken.current = focusKeys;
  const masks = useMemo(
    () =>
      model === null || focusToken.current.length === 0
        ? NO_MASKS
        : buildInteractionMasks(model.scene.batches, focusToken.current, semanticCandidates),
    [model, semanticCandidates, focusToken.current],
  );
  const firstMarkup = useRef<string | null>(null);
  if (firstMarkup.current === null && !deferred && model !== null)
    firstMarkup.current = renderStackHTML(model.scene, strata, plotId, label);
  const initialHTML = useMemo(() => ({ __html: firstMarkup.current ?? "" }), [firstMarkup.current]);
  const lastPainted = useRef<RenderModel | null>(null);
  const callbacks = useRef(props);
  callbacks.current = props;
  useContainerWidthObserver(root, props.width, !deferred || hasCommittedView, setContainerWidth);
  useHostLayoutEffect(() => {
    const element = stack.current;
    if (element === null || deferred) return () => {};
    // A child committed new props after this render read them: the rerender it scheduled paints.
    if (registry.getSnapshot() !== revision) return () => {};
    if (model === null) {
      destroyAllLives(lives.current);
      element.replaceChildren();
      setPaintedModel(null);
      return () => {};
    }
    const paint = () => {
      const complete = syncStrata(
        element,
        model.scene,
        strata,
        lives.current,
        plotId,
        label,
        masks,
      );
      setPaintedModel(complete ? model : null);
      if (complete && lastPainted.current !== model) {
        lastPainted.current = model;
        if (effectiveSpec !== null) callbacks.current.onrender?.(model, effectiveSpec);
      }
    };
    paint();
    if (!strata.some((stratum) => stratum.backend === "canvas")) return () => {};
    const observer = new MutationObserver(paint);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "style"],
    });
    // A local theme provider can override canvas CSS without replacing chart props.
    observer.observe(element, { attributes: true, attributeFilter: ["class", "style"] });
    return () => {
      observer.disconnect();
    };
  }, [model, strata, plotId, label, masks, effectiveSpec, registry, revision, deferred]);
  useHostLayoutEffect(
    () => () => {
      destroyAllLives(lives.current);
      lastPainted.current = null;
    },
    [],
  );
  useEffect(() => {
    if (deferred || registry.getSnapshot() !== revision) return;
    const diagnostics = [
      ...config.diagnostics,
      ...keyResolution.diagnostics,
      ...collectCompositionDiagnostics(registry.layers),
      ...legends.diagnostics,
    ];
    if (inspectChildren.length > 1)
      diagnostics.push(INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_DUPLICATE_INSPECT_CAPABILITY);
    for (const diagnostic of diagnostics) callbacks.current.ondiagnostic?.(diagnostic);
    if (config.inspect !== null && assembled !== null) {
      for (const diagnostic of collectInspectIntentDiagnostics(
        assembled.layers,
        config.inspect.mode,
      ))
        callbacks.current.ondiagnostic?.(diagnostic);
    }
  }, [config, keyResolution, assembled, registry, revision, deferred, legends.diagnostics]);
  useImperativeHandle(props.plotRef, () => ({
    resetScales() {
      runtime.resetScales();
      onZoom(null, "programmatic");
    },
    setZoom(domains) {
      onZoom({ ...zoom, ...domains }, "programmatic");
    },
    exportSvg(options) {
      return exportPlotSvg(plotExportInput(root.current, effectiveSpec, model, filters), options);
    },
    exportPng(options) {
      return exportPlotPng(plotExportInput(root.current, effectiveSpec, model, filters), options);
    },
  }));
  const canvasBatches = useMemo(
    () =>
      strata
        .filter((stratum) => stratum.backend === "canvas")
        .flatMap((stratum) => stratum.batches),
    [strata],
  );
  const liveText =
    inspectionLabel(interactions.inspection) ||
    (interactions.selected.length > 0 ? `${interactions.selected.length} selected` : "");
  const interactive = surfaceInteractive(config, focusPreviewInspect);
  const rectangles = plotOverlayRectangles(model, interactions.intervals, interactions.brush);
  return {
    deferred,
    ready: isPlotReady(props.width, containerWidth, model, paintedModel),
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
    semanticCandidates,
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

function PlotSurfaceView({ state }: { state: PlotSurfaceState }) {
  const {
    ready,
    props,
    config,
    interactions,
    legends,
    onZoom,
    root,
    capture,
    stack,
    model,
    height,
    initialHTML,
    semanticCandidates,
    rectangles,
    assembled,
    interactive,
    plotId,
    label,
    liveText,
    canvasBatches,
  } = state;
  return (
    <div>
      <div
        ref={root}
        className={`gg-plot-root${typeof props.width === "number" ? "" : " gg-container-width"}`}
        data-gg-ready={ready ? "true" : "false"}
        style={{
          position: "relative",
          width: typeof props.width === "number" ? props.width : "100%",
          height,
          ...(model === null ? {} : themeTokensToCssVars(model.scene.theme)),
        }}
      >
        <div
          ref={stack}
          className="gg-stratum-stack"
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          dangerouslySetInnerHTML={initialHTML}
        />
        {model !== null && (
          <PlotOverlay
            model={model}
            inspection={interactions.inspection}
            seed={interactions.seed}
            candidates={semanticCandidates}
            selected={interactions.selected}
            emphasized={legends.emphasis}
            rectangles={rectangles}
            flipped={assembled?.coord?.type === "flip"}
            crosshair={config.inspect?.crosshair}
          />
        )}
        {interactive && (
          <div
            ref={capture}
            className="gg-capture"
            role="group"
            tabIndex={0}
            aria-label={label}
            aria-describedby={`${plotId}-description ${plotId}-active`}
            aria-controls={
              tooltipOptions(config.inspect) !== null && interactions.inspection !== null
                ? `${plotId}-tooltip`
                : undefined
            }
            style={{
              position: "absolute",
              inset: 0,
              touchAction: interactions.activeTool.endsWith("-area") ? "none" : "pan-y pinch-zoom",
              cursor: interactions.activeTool.endsWith("-area") ? "crosshair" : "auto",
            }}
            onPointerDown={interactions.onPointerDown}
            onPointerMove={interactions.onPointerMove}
            onPointerUp={interactions.onPointerUp}
            onPointerCancel={interactions.onPointerCancel}
            onLostPointerCapture={interactions.onLostPointerCapture}
            onPointerLeave={interactions.onPointerLeave}
            onFocus={interactions.onFocus}
            onBlur={interactions.onBlur}
            onKeyDown={interactions.onKeyDown}
            onDoubleClick={() => {
              if (config.zoom !== null) onZoom(null, "pointer");
            }}
          />
        )}
        {legends.focusEntries.length > 0 && (
          <ReactLegendChrome
            model={model!}
            entries={legends.focusEntries}
            previewIdentity={legends.previewIdentity}
            pressedIdentity={legends.pressedIdentity}
            focusEntry={legends.focusEntry}
            clearPreview={legends.clearPreview}
            clearFocus={legends.clearFocus}
          />
        )}
        <InspectTooltip
          model={model}
          assembled={assembled}
          inspect={config.inspect}
          inspection={interactions.inspection}
          canPin={interactions.activeTool === "inspect"}
          plotId={plotId}
          onClose={interactions.closeInspection}
          onEnter={interactions.onTooltipEnter}
          onLeave={interactions.onTooltipLeave}
        />
        {interactive && (
          <>
            <p id={`${plotId}-description`} style={visuallyHidden}>
              Use arrow keys to explore data. Enter pins inspection or selects a point. For area
              tools, Enter starts and finishes a selection; arrow keys move its boundary. Escape
              cancels. Delete clears selection.
            </p>
            <p id={`${plotId}-active`} style={visuallyHidden}>
              {liveText}
            </p>
            <div role="status" aria-live="polite" aria-atomic="true" style={visuallyHidden}>
              {liveText}
            </div>
          </>
        )}
      </div>
      {legends.controls}
      {model !== null && canvasBatches.length > 0 && (
        <CanvasAccessibility model={model} batches={canvasBatches} label={label} />
      )}
    </div>
  );
}
