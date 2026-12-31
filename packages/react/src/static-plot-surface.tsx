import { assemblePortableSpec } from "@ggts-sh/compose";
import {
  isContainerWidthProp,
  isHostPlotLayer,
  plotLabel,
  resolvePlotSize,
  sameValue,
  splitPlotLook,
  toLayerInput,
} from "@ggts-sh/compose/internal";
import { planStrata, sceneLabel } from "@ggts-sh/core/internal";
import {
  preparePipeline,
  type GeometryBatch,
  type RenderModel,
  type ScaleState,
} from "@ggts-sh/core";
import {
  a11yMarkCount,
  a11yRows,
  createPaintLedger,
  getCanvasPainter,
  isPlotReady,
  observeContainerWidth,
  themeTokensToCssVars,
} from "@ggts-sh/core/dom";
import type { LiveSvgHandle } from "@ggts-sh/core/svg-live";
import type { PortableSpec } from "@ggts-sh/spec";
import type { ForwardedRef, ReactElement } from "react";
import {
  useCallback,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { useHostLayoutEffect } from "./host-effect.js";
import {
  useEquivalent,
  useRegistryCommit,
  useRegistryRevisions,
  type LayerRegistry,
  type RenderPass,
} from "./registry.js";
import { captureRenderError, useThrowSettledError, type CaptureResult } from "./render-error.js";
import type { GGPlotStaticHandle, GGPlotStaticProps } from "./static-plot-props.js";
import {
  destroyAllLives,
  ensureCanvasPainter,
  labelStrata,
  renderStackHTML,
  syncStrata,
  useThemeRepaint,
} from "./strata-sync.js";

export type StaticSurfaceProps = Omit<GGPlotStaticProps, "children"> & {
  registry: LayerRegistry;
  pass: RenderPass;
  plotRef: ForwardedRef<GGPlotStaticHandle>;
};

const EMPTY_MASKS = Object.freeze([]);
const subscribeNoop = () => () => {};
const clientRenderIsServer = () => false;
const serverRenderIsServer = () => true;

const srOnlyStyle = {
  position: "absolute" as const,
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap" as const,
  border: 0,
};

function StaticCanvasA11y({
  model,
  batches,
  label,
}: {
  model: RenderModel;
  batches: GeometryBatch[];
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const table = useMemo(() => (open ? a11yRows(model, batches) : null), [open, model, batches]);
  const total = useMemo(() => a11yMarkCount(batches), [batches]);
  return (
    <div className="gg-canvas-a11y">
      <div
        role="img"
        aria-label={`${label} — ${total} canvas-rendered marks. Use the data table.`}
        style={srOnlyStyle}
      />
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        {open ? "Hide data table" : "Show data table"}
      </button>
      {table !== null && (
        <div style={{ overflow: "auto", maxHeight: 320 }}>
          <table>
            <caption>{label}</caption>
            <thead>
              <tr>
                {table.fields.map((field) => (
                  <th key={field} scope="col">
                    {field}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, index) => (
                <tr key={index}>
                  {row.map((value, cell) => (
                    <td key={cell}>{value === null || value === undefined ? "" : String(value)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {table.total > table.rows.length && (
            <p>
              First {table.rows.length} of {table.total} rows.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function assembleStaticSpec(input: {
  props: Pick<GGPlotStaticProps, "spec" | "data" | "edition">;
  aes: GGPlotStaticProps["aes"];
  layers: GGPlotStaticProps["layers"];
  theme: GGPlotStaticProps["theme"];
  labs: GGPlotStaticProps["labs"];
  registry: LayerRegistry;
  drawn: PortableSpec | null;
}): PortableSpec | null {
  const { props, aes, layers, theme, labs, registry, drawn } = input;
  if (props.spec !== undefined) {
    return assemblePortableSpec({ spec: props.spec, layers: [] });
  }
  return assemblePortableSpec({
    ...(props.data !== undefined && { data: props.data }),
    ...(aes !== undefined && { aes }),
    ...(theme !== undefined && { theme }),
    ...(labs !== undefined && { labs }),
    ...(props.edition !== undefined && { edition: props.edition }),
    layers: layers ?? registry.markLayers.map(toLayerInput),
    plotLayers: registry.layers.filter((layer) => layer.kind !== "mark" && !isHostPlotLayer(layer)),
    drawn,
  });
}

function useStaticPlotSurface(props: StaticSurfaceProps, hasCommittedView: boolean) {
  const { registry } = props;
  useRegistryCommit(registry, props.pass);
  const { revision, layerRevision, deferErrors } = useRegistryRevisions(registry);
  const root = useRef<HTMLDivElement | null>(null);
  const stack = useRef<HTMLDivElement | null>(null);
  const lives = useRef(new Map<number, LiveSvgHandle>());
  const paintLedger = useRef(createPaintLedger());
  const plotId = `gg-${useId().replaceAll(/[^a-zA-Z0-9_-]/g, "")}`;
  const [containerSize, setContainerSize] = useState({ width: 0, positive: false });
  const onContainerMeasure = useCallback((measured: number, positive: boolean) => {
    setContainerSize((prev) => {
      const nextWidth = positive ? measured : prev.width;
      return prev.width === nextWidth && prev.positive === positive
        ? prev
        : { width: nextWidth, positive };
    });
  }, []);
  const [, setPaintState] = useState({ runId: -1, count: 0 });
  const [canvasLoadEpoch, setCanvasLoadEpoch] = useState(0);
  const [clientFlush, setClientFlush] = useState(false);

  const aes = useEquivalent(props, "aes");
  const layers = useEquivalent(props, "layers");
  const theme = useEquivalent(props, "theme");
  const labs = useEquivalent(props, "labs");
  const drawn = useRef<CaptureResult<PortableSpec | null> | null>(null);
  const assembledResult = useMemo(() => {
    const last = drawn.current;
    const next = captureRenderError(
      () =>
        assembleStaticSpec({
          props,
          aes,
          layers,
          theme,
          labs,
          registry,
          drawn: last?.value ?? null,
        }),
      null,
      deferErrors,
    );
    if (props.spec !== undefined) return next;
    if (last !== null && last.value !== null && sameValue(last.value, next.value)) return last;
    drawn.current = next;
    return next;
  }, [
    props.spec,
    props.data,
    props.edition,
    aes,
    layers,
    theme,
    labs,
    registry,
    layerRevision,
    deferErrors,
  ]);
  const assembled = assembledResult.value;
  const { width, height } = resolvePlotSize({
    width: props.width,
    height: props.height,
    containerWidth: containerSize.width > 0 ? containerSize.width : null,
    assembledWidth: assembled?.width,
    assembledHeight: assembled?.height,
  });

  const keptPlot = useRef<PortableSpec | null>(null);
  const split = useMemo(() => {
    if (assembled === null) return null;
    const next = splitPlotLook(assembled, props.spec === undefined ? keptPlot.current : null);
    keptPlot.current = next.plot;
    return next;
  }, [assembled, props.spec]);

  const scales = useRef<Record<string, ScaleState> | null>(null);
  const [epoch, setEpoch] = useState(0);
  const prepared = useMemo(() => {
    const plot = split?.plot ?? null;
    if (plot === null) return { ok: true as const, value: null, error: null };
    return captureRenderError(
      () => preparePipeline(plot, scales.current === null ? {} : { prevScales: scales.current }),
      null,
      deferErrors,
    );
  }, [split?.plot, deferErrors, epoch]);
  const computed = useMemo(() => {
    const atSize = prepared.value;
    if (atSize === null) return { ...prepared, value: null };
    return captureRenderError<RenderModel | null>(
      () => atSize({ width, height }, split?.look),
      null,
      deferErrors,
    );
  }, [prepared, width, height, split?.look, deferErrors]);
  const model = computed.value;
  const strata = useMemo(
    () => (model === null ? [] : planStrata(model.scene, model.layerBackends)),
    [model],
  );
  const deferredError = assembledResult.error ?? computed.error;
  const deferred = deferredError !== null;
  useThrowSettledError(registry, revision, deferredError);

  const pendingDisposal = useRef(new Set<RenderModel>());
  useHostLayoutEffect(() => {
    if (model === null) return () => {};
    pendingDisposal.current.delete(model);
    if (registry.getLayerSnapshot() === layerRevision) scales.current = model.scales.state;
    return () => {
      const pending = pendingDisposal.current;
      pending.add(model);
      queueMicrotask(() => {
        if (pending.delete(model)) model.dispose();
      });
    };
  }, [model]);

  const label = plotLabel({
    ariaLabel: props.ariaLabel,
    labsTitle: assembled?.labs?.title,
    fallbackLabel: model === null ? undefined : sceneLabel(model.scene),
  });
  const isServer = useSyncExternalStore(subscribeNoop, clientRenderIsServer, serverRenderIsServer);
  const firstMarkup = useRef<string | null>(null);
  if (firstMarkup.current === null && isServer && !deferErrors && model !== null) {
    firstMarkup.current = renderStackHTML(model.scene, strata, plotId, label);
  }
  const initialHTML = useMemo(
    () => (firstMarkup.current === null ? undefined : { __html: firstMarkup.current }),
    [firstMarkup.current],
  );

  const lastPainted = useRef<RenderModel | null>(null);
  const repaint = useRef(() => {});
  const callbacks = useRef(props);
  callbacks.current = props;
  const canvasCount = strata.filter((stratum) => stratum.backend === "canvas").length;
  const hasCanvas = canvasCount > 0;

  useHostLayoutEffect(() => {
    const element = root.current;
    if ((!deferred || hasCommittedView) && isContainerWidthProp(props.width) && element !== null) {
      return observeContainerWidth(element, onContainerMeasure);
    }
    return () => {};
  }, [props.width, deferred, hasCommittedView, onContainerMeasure]);

  useHostLayoutEffect(() => {
    const element = stack.current;
    if (element === null || deferred) return () => {};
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
        EMPTY_MASKS,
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
        if (assembled !== null) callbacks.current.onrender?.(model, assembled);
      }
    };
    paint();
    repaint.current = () => {
      paint(true);
    };
    if (hasCanvas && getCanvasPainter() === null) {
      let cancelled = false;
      void ensureCanvasPainter().then((loaded) => {
        if (loaded && !cancelled) setCanvasLoadEpoch((count) => count + 1);
      });
      return () => {
        cancelled = true;
      };
    }
    return () => {};
  }, [model, strata, canvasLoadEpoch, plotId, assembled, registry, layerRevision, deferred]);

  const canvasBatches = useMemo(
    () =>
      strata
        .filter((stratum) => stratum.backend === "canvas")
        .flatMap((stratum) => stratum.batches),
    [strata],
  );
  useThemeRepaint(root, !deferred && hasCanvas, repaint);
  useHostLayoutEffect(() => {
    if (stack.current !== null && !deferred) labelStrata(stack.current, label);
  }, [label, deferred]);
  useHostLayoutEffect(
    () => () => {
      destroyAllLives(lives.current);
      lastPainted.current = null;
    },
    [],
  );

  useImperativeHandle(props.plotRef, () => ({
    resetScales() {
      scales.current = null;
      setEpoch((value) => value + 1);
    },
  }));

  const ready =
    clientFlush &&
    isPlotReady({
      hasModel: model !== null,
      widthMode: isContainerWidthProp(props.width) ? "container" : "fixed",
      containerHasPositiveWidth: containerSize.positive,
      hasCanvas,
      paintComplete: model !== null && paintLedger.current.isComplete(model.runId, canvasCount),
    });

  return {
    deferred,
    ready,
    props,
    root,
    stack,
    model,
    height,
    initialHTML,
    label,
    canvasBatches,
  };
}

export function StaticPlotSurface(props: StaticSurfaceProps) {
  const lastView = useRef<ReactElement | null>(null);
  props.registry.beginRead(props.pass);
  try {
    const state = useStaticPlotSurface(props, lastView.current !== null);
    const containerWidth = isContainerWidthProp(state.props.width);
    const view = state.deferred ? (
      lastView.current
    ) : (
      <div>
        <div
          ref={state.root}
          className={`gg-plot-root${containerWidth ? " gg-container-width" : ""}`}
          data-gg-ready={state.ready ? "true" : "false"}
          style={{
            position: "relative",
            width: containerWidth ? "100%" : state.props.width,
            height: state.height,
            ...(state.model === null ? {} : themeTokensToCssVars(state.model.scene.theme)),
          }}
        >
          <div
            ref={state.stack}
            className="gg-stratum-stack"
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
            suppressHydrationWarning
            dangerouslySetInnerHTML={state.initialHTML}
          />
        </div>
        {state.model !== null && state.canvasBatches.length > 0 && (
          <StaticCanvasA11y model={state.model} batches={state.canvasBatches} label={state.label} />
        )}
      </div>
    );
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
