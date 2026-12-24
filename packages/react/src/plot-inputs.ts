import { useMemo, useCallback, useRef, useSyncExternalStore, type RefObject } from "react";
import type { ForwardedRef } from "react";
import {
  isFacetedPlotIntent,
  resolveInteractionScope,
  sameValue,
  splitPlotLook,
} from "@ggts-sh/compose";
import { sceneLabel } from "@ggts-sh/core";
import type { RenderModel, PlotRect } from "@ggts-sh/core";
import {
  normalizeInteractionConfig,
  applyZoomToSpec,
  filterZoomDomainsByMode,
  collectSemanticMarks,
  resolveSemanticKeysForPlot,
  sameMarks,
  sameSourceRows,
} from "@ggts-sh/core/interaction";
import type {
  PlotInteractionInterval,
  PlotInteractionScope,
  ReadonlyIntervalDomains,
  ResolveSemanticKeysResult,
  SourceKeysOf,
  ZoomDomains,
} from "@ggts-sh/core/interaction";
import type { PortableSpec } from "@ggts-sh/spec";
import { assembleFromProps } from "./plot-assemble.js";
import { hostDatumKey } from "./plot-host-identity.js";
import { useHostLayoutEffect } from "./host-effect.js";
import { captureRenderError, firstCapturedError, type CaptureResult } from "./render-error.js";
import type { PlotInteractionsState } from "./plot-interactions.js";
import type { SemanticMarks } from "./plot-interactions-state.js";
import type { GGPlotProps, GGPlotHandle } from "./plot-props.js";
import type { DatumKey } from "./datum-key.js";
import type { InspectOptions, ResolvedInteractionConfig } from "./interaction.js";
import { useEquivalent, type LayerRegistry, type RenderPass } from "./registry.js";

export function useContainerWidthObserver(
  root: RefObject<HTMLDivElement | null>,
  width: GGPlotProps["width"],
  enabled: boolean,
  onMeasure: (measured: number) => void,
): void {
  useHostLayoutEffect(() => {
    const element = root.current;
    if (!enabled || typeof width === "number" || element === null) return () => {};
    const observer = new ResizeObserver((entries) => {
      const measured = entries[0]?.contentRect.width;
      if (measured !== undefined) onMeasure(measured);
    });
    observer.observe(element);
    onMeasure(element.getBoundingClientRect().width);
    return () => {
      observer.disconnect();
    };
  }, [width, enabled, onMeasure]);
}

export function hasPlotLegendIntent(
  registry: LayerRegistry,
  props: Pick<GGPlotProps, "legendFocus" | "legendFilter">,
): boolean {
  return (
    registry.layers.some(
      (layer) =>
        (layer.kind === "legendFocus" || layer.kind === "legendFilter") && layer.value !== null,
    ) ||
    Boolean(props.legendFocus) ||
    Boolean(props.legendFilter)
  );
}

const FALLBACK_SCOPE: PlotInteractionScope = Object.freeze({ keys: "default" });
const EMPTY_KEY_RESOLUTION: ResolveSemanticKeysResult = {
  keys: new Map<number, PropertyKey | null>(),
  diagnostics: [],
};

function sameKeys(a: ResolveSemanticKeysResult, b: ResolveSemanticKeysResult): boolean {
  if (a.diagnostics.length + b.diagnostics.length > 0 || a.keys.size !== b.keys.size) return false;
  for (const [row, key] of a.keys) if (!Object.is(b.keys.get(row), key)) return false;
  return true;
}

/** `shown` is new when the marks are not the same. One list serves all sizes with the same marks. */
export function useSemanticMarks(
  shown: object | null,
  sourceKeysOf: SourceKeysOf<PropertyKey>,
): SemanticMarks {
  return useMemo(() => {
    let list: ReturnType<SemanticMarks> | undefined;
    return (model) =>
      (list ??= collectSemanticMarks(model.candidates, ({ lineage }) =>
        sourceKeysOf(model.lineage.keys(lineage)),
      ));
  }, [shown, sourceKeysOf]);
}

type Shown = {
  readonly model: RenderModel | null;
  readonly prepared: unknown;
  readonly batches: RenderModel["scene"]["batches"];
  /** New when the marks show other rows. */
  readonly rows: object;
  /** New when the marks are not the same, so that more than their places changed. */
  readonly marks: object;
};

export function usePlotSemanticKeys(input: {
  enabled: boolean;
  deferErrors: boolean;
  model: RenderModel | null;
  /** The part of the run that all sizes share. */
  prepared: unknown;
  layers: readonly { readonly geom: string; readonly params?: Record<string, unknown> }[];
  datumKey: DatumKey;
  priorKeys: Map<number, PropertyKey>;
}) {
  // Most new sizes show the same marks.
  const model = input.enabled ? input.model : null;
  const { prepared } = input;
  const shown = useRef<Shown>({ model: null, prepared: null, batches: [], rows: {}, marks: {} });
  if (shown.current.model !== model) {
    const last = shown.current;
    const batches = [...(model?.scene.batches ?? [])];
    const rows = sameSourceRows(last.batches, batches) ? last.rows : {};
    const same = last.prepared === prepared && sameMarks(last.batches, batches);
    shown.current = { model, prepared, batches, rows, marks: same ? last.marks : {} };
  }
  const result = useMemo(
    () =>
      captureRenderError(
        () =>
          resolveSemanticKeysForPlot({
            model,
            layers: input.layers,
            datumKey: input.datumKey,
            priorKeys: input.priorKeys,
          }),
        EMPTY_KEY_RESOLUTION,
        input.deferErrors,
      ),
    [
      input.enabled,
      input.deferErrors,
      input.prepared,
      shown.current.rows,
      input.layers,
      input.datumKey,
      input.priorKeys,
    ],
  );
  // An inline identity function is new in each render. With equal keys, the marks stay as they are.
  const kept = useRef(result);
  if (
    kept.current !== result &&
    !(kept.current.ok && result.ok && sameKeys(kept.current.value, result.value))
  )
    kept.current = result;
  return { resolution: kept.current, marks: input.enabled ? shown.current.marks : input.model };
}

const selection = (axis: ReadonlyIntervalDomains["x"]) =>
  axis === undefined
    ? undefined
    : axis.kind === "band"
      ? { kind: "band" as const, keys: axis.values }
      : { kind: "continuous" as const, domain: axis.domain };

function intervalPixels(
  model: RenderModel,
  panelId: string,
  domains: ReadonlyIntervalDomains,
): PlotRect | null {
  const panel = model.viewport.panel(panelId);
  if (panel === null) return null;
  const x = selection(domains.x);
  const y = selection(domains.y);
  return panel.project({ ...(x !== undefined && { x }), ...(y !== undefined && { y }) });
}

export function plotLabel(props: GGPlotProps, model: RenderModel | null): string {
  return props.ariaLabel ?? (model === null ? "Chart" : sceneLabel(model.scene));
}

export function plotOverlayRectangles(
  model: RenderModel | null,
  intervals: readonly PlotInteractionInterval<PropertyKey>[],
  brush: PlotRect | null,
): PlotRect[] {
  const rects =
    model === null
      ? []
      : intervals.flatMap((record) => {
          const rect = intervalPixels(model, record.panelId, record.domains);
          return rect === null ? [] : [rect];
        });
  return brush === null ? rects : [...rects, brush];
}

export function isPlotReady(
  width: GGPlotProps["width"],
  containerWidth: number,
  model: RenderModel | null,
  paintedModel: RenderModel | null,
): boolean {
  return (
    (typeof width === "number" || containerWidth > 0) && model !== null && paintedModel === model
  );
}

export const NO_KEYS: readonly PropertyKey[] = [];

/**
 * `muteSiblings` de-emphasizes sibling rect marks only, the rule `mergePresentationFocusKeys`
 * gives the Svelte host without legend emphasis (#633). Other kinds keep tooltip and hover
 * chrome, because a mask change repaints every canvas mark (#1919). This host does not add a
 * hovered mark to a non-empty legend emphasis, so it does not call that helper.
 */
export function inspectionKeys(
  config: ResolvedInteractionConfig,
  interactions: PlotInteractionsState,
): readonly PropertyKey[] {
  const { inspection, seed } = interactions;
  if (config.inspect?.muteSiblings !== true || inspection === null || seed?.kind !== "rects")
    return NO_KEYS;
  return inspection.focus.sourceKeys;
}

export type SurfaceProps = Omit<GGPlotProps, "key" | "children"> & {
  registry: LayerRegistry;
  pass: RenderPass;
  plotRef: ForwardedRef<GGPlotHandle>;
};
/** `rows` is the source of the drawn rows. Row keys start again when it changes. */
type AssembledPlot = CaptureResult<PortableSpec | null> & { readonly rows: unknown };

export function usePlotInputs(
  props: SurfaceProps,
  revision: number,
  layerRevision: number,
  containerWidth: number,
  localZoom: ZoomDomains | null,
  deferErrors: boolean,
) {
  const { registry } = props;
  const width =
    typeof props.width === "number" ? props.width : containerWidth > 0 ? containerWidth : 832;
  const height = props.height ?? 400;
  const aes = useEquivalent(props, "aes");
  const layers = useEquivalent(props, "layers");
  const drawn = useRef<AssembledPlot>(null);
  const assembledResult = useMemo(() => {
    const last = drawn.current;
    const next: AssembledPlot = {
      ...captureRenderError(
        () => assembleFromProps(props, aes, layers, registry, last?.value ?? null),
        null,
        deferErrors,
      ),
      rows: props.data ?? props.spec?.data,
    };
    if (props.spec !== undefined) return next;
    // For example `data={rows.filter(…)}`: each parent render makes equal rows in a new array.
    if (last !== null && last.value !== null && sameValue(last.value, next.value)) return last;
    drawn.current = next;
    return next;
  }, [props.spec, props.data, aes, layers, props.a11y, registry, layerRevision, deferErrors]);
  const assembled = assembledResult.value;
  const keptPlot = useRef<PortableSpec>(null);
  const split = useMemo(() => {
    if (assembled === null) return null;
    // Rows of the `spec` prop are not copies, so a change of them in place needs a new run.
    const next = splitPlotLook(assembled, props.spec === undefined ? keptPlot.current : null);
    keptPlot.current = next.plot;
    return next;
  }, [assembled]);
  const inspectChildren = useMemo(() => registry.capabilities("inspect"), [registry, revision]);
  const inspect =
    inspectChildren.length > 0 ? (inspectChildren.at(-1) as InspectOptions) : props.inspect;
  const config = useMemo(
    () =>
      normalizeInteractionConfig(
        {
          ...(inspect !== undefined && { inspect }),
          ...(props.select !== undefined && { select: props.select }),
          ...(props.zoom !== undefined && { zoom: props.zoom }),
          ...(props.tool !== undefined && { tool: props.tool }),
          ...(props.legendFocus !== undefined && { legendFocus: props.legendFocus }),
        },
        { faceted: isFacetedPlotIntent({ assembled }) },
      ),
    [inspect, props.select, props.zoom, props.tool, props.legendFocus, assembled],
  );
  const datumKey = useMemo(
    () => hostDatumKey(props, registry, undefined, assembled?.data),
    [
      props.identity,
      props.inspect,
      props.select,
      props.interaction,
      props.data,
      assembled?.data,
      registry,
      revision,
    ],
  );
  const scopeResult = useMemo(
    () =>
      captureRenderError(
        () =>
          assembledResult.ok
            ? resolveInteractionScope({
                interaction: props.interaction,
                ...(props.interactionScope !== undefined && {
                  interactionScope: props.interactionScope,
                }),
                zoom: props.zoom ?? false,
                faceted: isFacetedPlotIntent({ assembled }),
                assembled,
                datumKey,
              })
            : FALLBACK_SCOPE,
        FALLBACK_SCOPE,
        deferErrors,
      ),
    [
      assembledResult.ok,
      props.interaction,
      props.interactionScope,
      props.zoom,
      assembled,
      datumKey,
      deferErrors,
    ],
  );
  const scope = scopeResult.value;
  const controlledZoomResult = captureRenderError(
    () => (assembledResult.ok && scopeResult.ok ? (props.interaction?.zoom(scope) ?? null) : null),
    null,
    deferErrors,
  );
  const zoomX = controlledZoomResult.value?.x;
  const zoomY = controlledZoomResult.value?.y;
  const zoom = useMemo(
    () =>
      filterZoomDomainsByMode(
        props.interaction === undefined
          ? localZoom
          : {
              ...(zoomX !== undefined && { x: zoomX }),
              ...(zoomY !== undefined && { y: zoomY }),
            },
        config.zoom?.mode ?? null,
      ),
    [localZoom, props.interaction, zoomX, zoomY, config.zoom?.mode],
  );
  const error = firstCapturedError(
    assembledResult.error,
    scopeResult.error,
    controlledZoomResult.error,
  );
  const effectiveSpec = useMemo(
    () => (error !== null || assembled === null ? null : applyZoomToSpec(assembled, zoom)),
    [error, assembled, zoom],
  );
  const plot = split?.plot ?? null;
  const zoomedPlot = useMemo(
    () => (error !== null || plot === null || zoom === null ? null : applyZoomToSpec(plot, zoom)),
    [error, plot, zoom],
  );
  return {
    width,
    height,
    assembled,
    plot,
    zoomedPlot,
    look: split?.look,
    rows: assembledResult.rows,
    inspectChildren,
    config,
    datumKey,
    scope,
    zoom,
    effectiveSpec,
    error,
  };
}

export function useInteractionRevision(interaction: GGPlotProps["interaction"]): void {
  useSyncExternalStore(
    useCallback(
      (listener: () => void) => interaction?.subscribe(listener) ?? (() => {}),
      [interaction],
    ),
    () => interaction?.revision ?? 0,
    () => interaction?.revision ?? 0,
  );
}
