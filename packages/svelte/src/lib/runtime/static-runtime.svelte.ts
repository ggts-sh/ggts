/**
 * Static plot runtime for `<GGPlotStatic>`.
 *
 * Reuses non-interactive assembly (`@ggts-sh/compose`), `preparePipeline`
 * (`@ggts-sh/core`), and DOM sizing/paint helpers (`@ggts-sh/core/dom`).
 * Does not call `installCandidates()` and imports nothing from
 * `@ggts-sh/core/interaction` or `./interaction/`.
 */
import { assemblePortableSpec } from "@ggts-sh/compose";
import {
  isContainerWidthProp,
  resolvePlotSize,
  sameValue,
  snapshotValue,
  splitPlotLook,
  toLayerInput,
  type GrammarLayerKind,
  type Layer,
  type SplitPlot,
} from "@ggts-sh/compose/internal";
import { preparePipeline, type RenderModel, type ScaleState } from "@ggts-sh/core";
import { planStrata, type Stratum } from "@ggts-sh/core/internal";
import { createPaintLedger, isPlotReady, observeContainerWidth } from "@ggts-sh/core/dom";
import type { LayerInput, PortableSpec } from "@ggts-sh/spec";
import { untrack } from "svelte";

import type { LayerRegistry } from "../geoms/registry.svelte.js";
import { isHostPlotLayer } from "../layers/types.js";
import type { GGPlotStaticProps } from "../static-plot-props.js";
import { ssrSafeDerived } from "./ssr-derived.svelte.js";

type GrammarLayer = Extract<Layer, { readonly kind: GrammarLayerKind }>;

const isGrammarLayer = (layer: Layer): layer is GrammarLayer =>
  layer.kind !== "mark" && !isHostPlotLayer(layer);

export type StaticPlotRuntimeHost = {
  readonly registry: LayerRegistry;
  readonly root: () => HTMLDivElement | null;
  readonly props: GGPlotStaticProps;
};

export type StaticPlotRuntime = {
  readonly assembled: PortableSpec | null;
  readonly model: RenderModel | null;
  readonly resolvedWidth: number;
  readonly resolvedHeight: number;
  readonly strata: readonly Stratum[];
  readonly hasCanvas: boolean;
  readonly ready: boolean;
  notifyPainted(runId: number, stratumKey: string): void;
  resetScales(): void;
};

export function createStaticPlotRuntime(host: StaticPlotRuntimeHost): StaticPlotRuntime {
  const readGrammar = () => ({
    aes: host.props.aes,
    theme: host.props.theme,
    labs: host.props.labs,
    edition: host.props.edition,
    marks: host.registry.markLayers.map((layer) => {
      const { data: _rows, ...mark } = toLayerInput(layer);
      return mark;
    }),
    plotLayers: host.registry.layers
      .filter(isGrammarLayer)
      .map(({ kind, value }) => ({ kind, value }) as GrammarLayer),
  });

  let keptGrammar: ReturnType<typeof readGrammar> | undefined;
  const grammar = ssrSafeDerived(() => {
    const next = readGrammar();
    if (!sameValue(keptGrammar, next)) keptGrammar = snapshotValue(next) as typeof next;
    return keptGrammar!;
  });

  let drawn: PortableSpec | null = null;
  let drawnFrom: readonly unknown[] = [];

  const assembled = ssrSafeDerived((): PortableSpec | null => {
    const spec = host.props.spec;
    if (spec !== undefined) return assemblePortableSpec({ spec, layers: [] });
    const settings = grammar();
    const { aes, theme, labs, edition, marks, plotLayers } = settings;
    const data = host.props.data;
    const layers = host.props.layers;
    const { markLayers } = host.registry;
    if (typeof window === "undefined") {
      const from = [settings, data, layers, ...markLayers.map((layer) => layer.data)];
      if (from.length === drawnFrom.length && from.every((input, i) => input === drawnFrom[i])) {
        return drawn;
      }
      drawnFrom = from;
    }
    const next = assemblePortableSpec({
      ...(data !== undefined && { data }),
      ...(aes !== undefined && { aes }),
      ...(theme !== undefined && { theme }),
      ...(labs !== undefined && { labs }),
      ...(edition !== undefined && { edition }),
      layers:
        (snapshotValue(layers) as typeof layers) ??
        markLayers.map(
          ({ geom, data: rows }, i) =>
            ({ ...marks[i], ...toLayerInput({ geom, data: rows }) }) as LayerInput,
        ),
      plotLayers,
      drawn,
    });
    if (!sameValue(drawn, next)) drawn = next;
    return drawn;
  });

  const copiesRows = ssrSafeDerived(() => host.props.spec === undefined);
  let keptPlot: PortableSpec | null = null;
  const split = ssrSafeDerived((): SplitPlot | null => {
    const spec = assembled();
    if (spec === null) return null;
    const next = splitPlotLook(spec, copiesRows() ? keptPlot : null);
    keptPlot = next.plot;
    return next;
  });

  let containerWidth = $state<number | null>(null);
  let containerHasPositiveWidth = $state(false);

  $effect(() => {
    const el = host.root();
    if (!isContainerWidthProp(host.props.width) || el === null) return () => {};
    return observeContainerWidth(el, (width, positive) => {
      containerHasPositiveWidth = positive;
      if (positive) containerWidth = width;
    });
  });

  const resolvedSize = $derived(
    resolvePlotSize({
      width: host.props.width,
      height: host.props.height,
      containerWidth,
      assembledWidth: assembled()?.width,
      assembledHeight: assembled()?.height,
    }),
  );
  const resolvedWidth = $derived(resolvedSize.width);
  const resolvedHeight = $derived(resolvedSize.height);

  const scaleBox: { runId: number; scales: Record<string, ScaleState> | undefined } = {
    runId: -1,
    scales: undefined,
  };
  let scaleEpoch = $state(0);

  const plot = ssrSafeDerived(() => split()?.plot ?? null);
  const prepared = ssrSafeDerived(() => {
    void scaleEpoch;
    const spec = plot();
    if (spec === null) return null;
    return preparePipeline(
      spec,
      scaleBox.scales === undefined ? {} : { prevScales: scaleBox.scales },
    );
  });

  function resolveModel(): RenderModel | null {
    const atSize = prepared();
    if (atSize === null) return null;
    const m = atSize({ width: resolvedWidth, height: resolvedHeight }, split()?.look);
    if (m.runId > scaleBox.runId) {
      scaleBox.runId = m.runId;
      scaleBox.scales = m.scales.state;
    }
    return m;
  }

  const model: RenderModel | null = $derived.by(resolveModel);
  let ssrModel: RenderModel | null | undefined;
  let ssrStrata: readonly Stratum[] | undefined;

  const currentModel = (): RenderModel | null => {
    if (typeof window !== "undefined") return model;
    if (ssrModel !== undefined) return ssrModel;
    const next = resolveModel();
    if (next !== null) ssrModel = next;
    return next;
  };

  const resolveStrata = () => {
    const current = currentModel();
    return current === null ? [] : planStrata(current.scene, current.layerBackends);
  };
  const strata = $derived(resolveStrata());
  const currentStrata = (): readonly Stratum[] => {
    if (typeof window !== "undefined") return strata;
    if (ssrStrata !== undefined) return ssrStrata;
    const next = resolveStrata();
    if (ssrModel !== undefined) ssrStrata = next;
    return next;
  };
  const canvasCount = $derived(currentStrata().filter((s) => s.backend === "canvas").length);
  const hasCanvas = $derived(canvasCount > 0);

  const paintLedger = createPaintLedger();
  let paintEpoch = $state(0);
  function notifyPainted(runId: number, stratumKey: string): void {
    paintLedger.notify(runId, stratumKey);
    paintEpoch += 1;
  }

  function resetScales(): void {
    scaleBox.runId = -1;
    scaleBox.scales = undefined;
    ssrModel = undefined;
    ssrStrata = undefined;
    scaleEpoch++;
  }

  let clientFlush = $state(false);
  const ready = $derived.by(() => {
    void paintEpoch;
    if (!clientFlush) return false;
    return isPlotReady({
      hasModel: model !== null,
      widthMode: isContainerWidthProp(host.props.width) ? "container" : "fixed",
      containerHasPositiveWidth,
      hasCanvas,
      paintComplete: model !== null && paintLedger.isComplete(model.runId, canvasCount),
    });
  });

  $effect(() => {
    const m = model;
    return () => m?.dispose();
  });

  $effect(() => {
    const m = model;
    const spec = assembled();
    if (m !== null && spec !== null) untrack(() => host.props.onrender?.(m, spec));
  });

  $effect(() => {
    clientFlush = true;
  });

  return {
    get assembled() {
      return assembled();
    },
    get model() {
      return currentModel();
    },
    get resolvedWidth() {
      return resolvedWidth;
    },
    get resolvedHeight() {
      return resolvedHeight;
    },
    get strata() {
      return currentStrata();
    },
    get hasCanvas() {
      return typeof window === "undefined"
        ? currentStrata().some((s) => s.backend === "canvas")
        : hasCanvas;
    },
    get ready() {
      return ready;
    },
    notifyPainted,
    resetScales,
  };
}
