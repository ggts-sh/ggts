import { encodeKey, type CandidateFacts } from "@ggts-sh/core";
import {
  semanticAxisFromBounds,
  recomputePanelIntervalProjection,
  type PreciseBoundsApplyEvent,
  type PlotInteractionInterval,
  type IntervalSelection,
} from "@ggts-sh/core/interaction";
import { boundsEditorInputForScale, type BoundsEditorInput } from "@ggts-sh/core/interaction";
import { useMemo, useCallback, useSyncExternalStore, type RefObject } from "react";
import type { ForwardedRef } from "react";
import { isFacetedPlotIntent, resolveInteractionScope } from "@ggts-sh/compose";
import { sceneLabel } from "@ggts-sh/core";
import type { RenderModel, PlotRect } from "@ggts-sh/core";
import {
  normalizeInteractionConfig,
  applyZoomToSpec,
  filterZoomDomainsByMode,
  resolveSemanticKeysForPlot,
} from "@ggts-sh/core/interaction";
import type {
  PlotInteractionScope,
  ReadonlyIntervalDomains,
  ResolveSemanticKeysResult,
  ZoomDomains,
} from "@ggts-sh/core/interaction";
import { assembleFromProps } from "./plot-assemble.js";
import { hostDatumKey } from "./plot-host-identity.js";
import { useHostLayoutEffect } from "./host-effect.js";
import type { usePlotInteractions } from "./plot-interactions.js";
import type { GGPlotProps, GGPlotHandle } from "./plot-props.js";
import type { InspectOptions } from "./interaction.js";
import type { LayerRegistry, RenderPass } from "./registry.js";

type CapturedError = { readonly error: unknown };

type ClientResult<T> =
  | { readonly ok: true; readonly value: T; readonly error: null }
  | { readonly ok: false; readonly value: T; readonly error: CapturedError };

export function tryClient<T>(run: () => T, fallback: T): ClientResult<T> {
  try {
    return { ok: true, value: run(), error: null };
  } catch (error) {
    if (typeof window === "undefined") throw error;
    return { ok: false, value: fallback, error: { error } };
  }
}

export function firstCapturedError(
  ...candidates: readonly (CapturedError | null)[]
): CapturedError | null {
  for (const candidate of candidates) {
    if (candidate !== null) return candidate;
  }
  return null;
}

export function useThrowSettledError(
  registry: LayerRegistry,
  revision: number,
  deferredError: CapturedError | null,
): void {
  useHostLayoutEffect(() => {
    if (deferredError !== null && registry.getSnapshot() === revision) {
      throw deferredError.error;
    }
  });
}

export function useContainerWidthObserver(
  root: RefObject<HTMLDivElement | null>,
  width: GGPlotProps["width"],
  active: boolean,
  onMeasure: (measured: number) => void,
): void {
  useHostLayoutEffect(() => {
    const element = root.current;
    if (typeof width === "number" || element === null) return () => {};
    const observer = new ResizeObserver((entries) => {
      const measured = entries[0]?.contentRect.width;
      if (measured !== undefined) onMeasure(measured);
    });
    observer.observe(element);
    onMeasure(element.getBoundingClientRect().width);
    return () => {
      observer.disconnect();
    };
  }, [width, active]);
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

export function usePlotSemanticKeys(input: {
  enabled: boolean;
  model: RenderModel | null;
  layers: readonly { readonly geom: string; readonly params?: Record<string, unknown> }[];
  datumKey: ReturnType<typeof hostDatumKey>;
  priorKeys: Map<string, PropertyKey>;
}) {
  return useMemo(
    () =>
      tryClient(
        () =>
          resolveSemanticKeysForPlot({
            model: input.enabled ? input.model : null,
            layers: input.layers,
            datumKey: input.datumKey,
            priorKeys: input.priorKeys,
            dataToken: "data",
            specToken: "spec",
          }),
        EMPTY_KEY_RESOLUTION,
      ),
    [input.enabled, input.model, input.layers, input.datumKey, input.priorKeys],
  );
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

export function inspectionKeys(
  config: ReturnType<typeof usePlotInputs>["config"],
  interactions: ReturnType<typeof usePlotInteractions>,
): readonly PropertyKey[] {
  return config.inspect?.muteSiblings === true
    ? (interactions.inspection?.focus.sourceKeys ?? [])
    : [];
}

export type SurfaceProps = Omit<GGPlotProps, "key" | "children"> & {
  registry: LayerRegistry;
  pass: RenderPass;
  plotRef: ForwardedRef<GGPlotHandle>;
};
export function usePlotInputs(
  props: SurfaceProps,
  revision: number,
  containerWidth: number,
  localZoom: ZoomDomains | null,
) {
  const { registry } = props;
  const width =
    typeof props.width === "number" ? props.width : containerWidth > 0 ? containerWidth : 832;
  const height = props.height ?? 400;
  const assembledResult = useMemo(
    () => tryClient(() => assembleFromProps(props, registry), null),
    [props.spec, props.data, props.aes, props.layers, props.a11y, registry, revision],
  );
  const assembled = assembledResult.value;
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
      tryClient(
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
      ),
    [
      assembledResult.ok,
      props.interaction,
      props.interactionScope,
      props.zoom,
      assembled,
      datumKey,
    ],
  );
  const scope = scopeResult.value;
  const controlledZoomResult = tryClient(
    () => (assembledResult.ok && scopeResult.ok ? (props.interaction?.zoom(scope) ?? null) : null),
    null,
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
  return {
    width,
    height,
    assembled,
    inspectChildren,
    config,
    datumKey,
    scope,
    zoom,
    effectiveSpec,
    error,
  };
}

export function plotBoundsInputs(
  model: RenderModel | null,
  config: ReturnType<typeof usePlotInputs>["config"],
) {
  if (model === null) return [];
  const result: { panelId: string; input: BoundsEditorInput }[] = [];
  for (const panel of model.viewport.panels) {
    for (const action of ["select", "zoom"] as const) {
      const mode =
        action === "select"
          ? config.select?.type === "interval"
            ? config.select.mode
            : null
          : (config.zoom?.mode ?? null);
      if (mode === null) continue;
      for (const axis of ["x", "y"] as const) {
        if (mode !== "xy" && mode !== axis) continue;
        const scale = panel.axisEditModel(axis);
        if (action === "zoom" && scale.kind === "band") continue;
        const input = boundsEditorInputForScale({ axis, action, scale });
        if (input !== null) result.push({ panelId: panel.id, input });
      }
    }
  }
  return result;
}

export function preciseInterval(
  model: RenderModel,
  panelId: string,
  event: PreciseBoundsApplyEvent,
  intervals: readonly PlotInteractionInterval<PropertyKey>[],
  candidates: readonly (CandidateFacts & { keys: readonly PropertyKey[] })[],
  mode: "x" | "y" | "xy" | undefined,
): { event: IntervalSelection; domains: ReadonlyIntervalDomains } | null {
  const panel = model.viewport.panel(panelId);
  if (panel === null) return null;
  const scale = panel.axisEditModel(event.axis);
  const values = scale.kind === "band" ? scale.slice(event.bounds) : undefined;
  if (scale.kind === "band" && values === undefined) return null;
  const axis =
    scale.kind === "band"
      ? { kind: "band" as const, values: values!.map((value) => encodeKey(value)) }
      : semanticAxisFromBounds(scale.type, scale.transform, event.bounds);
  const previous = intervals.find((record) => record.panelId === panelId);
  const domains = { ...previous?.domains, [event.axis]: axis };
  const pixels = intervalPixels(model, panelId, domains);
  if (pixels === null) return null;
  const projection = recomputePanelIntervalProjection({ panelId, domains, candidates });
  return {
    domains,
    event: {
      type: "select",
      phase: "end",
      mode: mode ?? event.axis,
      panelId,
      domain: panel.invert(pixels),
      pixels,
      keys: projection.keys,
      lineageCount: projection.lineageCount,
      source: event.inputSource,
    },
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
