import { useEffect, useRef } from "react";
import {
  collectCompositionDiagnostics,
  compositionAdvisoryDedupKey,
  hasPlotLegendFilterIntent,
  hasPlotLegendIntent,
} from "@ggts-sh/compose/internal";
import {
  collectInspectIntentDiagnostics,
  discreteColorFillDomainSizes,
  inspectHighCardinalityDiagnostics,
} from "@ggts-sh/core/internal";
import { type RenderModel } from "@ggts-sh/core";
import {
  INTERACTION_DIAGNOSTIC_CATALOG,
  collectWiringDiagnostics,
  droppedInspectIdentityDiagnostics,
  duplicateInspectCapabilityDiagnostics,
  type InteractionDiagnostic,
  type ResolveSemanticKeysResult,
} from "@ggts-sh/core/interaction";
import type { PortableSpec } from "@ggts-sh/spec";

import type { ResolvedInteractionConfig } from "./interaction.js";
import type { GGPlotProps } from "./plot-props.js";
import type { LayerRegistry } from "./registry.js";

type Diagnostic = Parameters<NonNullable<GGPlotProps["ondiagnostic"]>>[0];

function collectZoomScaleDiagnostics(
  zoomMode: NonNullable<ResolvedInteractionConfig["zoom"]>["mode"] | null,
  xScaleType: string | null,
  yScaleType: string | null,
): InteractionDiagnostic[] {
  if (zoomMode === null) return [];
  const diagnostics: InteractionDiagnostic[] = [];
  if (zoomMode !== "y" && xScaleType === "band") {
    diagnostics.push({
      ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_INTERVAL_SCALE_UNSUPPORTED,
      prop: "scales.x",
      actual: "band",
    });
  }
  if (zoomMode !== "x" && yScaleType === "band") {
    diagnostics.push({
      ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_INTERVAL_SCALE_UNSUPPORTED,
      prop: "scales.y",
      actual: "band",
    });
  }
  return diagnostics;
}

/**
 * Deliver config, key-resolution, and legend diagnostics on recompute, and
 * deliver wiring, inspect-capability, composition, inspect-geom, and
 * high-cardinality advisories once per dedup key per plot instance.
 */
export function usePlotDiagnostics(input: {
  readonly props: GGPlotProps;
  readonly registry: LayerRegistry;
  readonly revision: number;
  readonly deferred: boolean;
  readonly assembled: PortableSpec | null;
  readonly model: RenderModel | null;
  readonly config: ResolvedInteractionConfig;
  readonly keyResolution: ResolveSemanticKeysResult;
  readonly legendDiagnostics: readonly InteractionDiagnostic[];
  readonly inspectRequested: boolean;
  readonly inspectChildCount: number;
  readonly droppedPropIdentity: boolean;
  readonly focusPreviewInspect: boolean;
  readonly prepared: object | null;
}): void {
  const callbacks = useRef(input.props);
  callbacks.current = input.props;
  const delivered = useRef(new Set<string>());

  const deliver = (diagnostic: Diagnostic): void => {
    const ondiagnostic = callbacks.current.ondiagnostic;
    ondiagnostic?.(diagnostic);
    const nodeEnv = (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process?.env
      ?.NODE_ENV;
    if (nodeEnv !== "production" && ondiagnostic === undefined) {
      console.warn(`[ggts:${diagnostic.code}] ${diagnostic.message}`);
    }
  };

  const zoomMode = input.config.zoom?.mode ?? null;
  const xScaleType = input.model?.scales.x.type ?? null;
  const yScaleType = input.model?.scales.y.type ?? null;

  useEffect(() => {
    if (input.deferred || input.registry.getSnapshot() !== input.revision) return;
    for (const diagnostic of [
      ...input.config.diagnostics,
      ...input.keyResolution.diagnostics,
      ...collectZoomScaleDiagnostics(zoomMode, xScaleType, yScaleType),
      ...input.legendDiagnostics,
    ]) {
      if (
        input.focusPreviewInspect &&
        diagnostic.code === "INTERACTION_TOOL_UNAVAILABLE" &&
        diagnostic.actual === "inspect"
      )
        continue;
      deliver(diagnostic);
    }
  }, [
    input.config,
    input.keyResolution,
    input.prepared,
    input.registry,
    input.revision,
    input.deferred,
    input.legendDiagnostics,
    input.focusPreviewInspect,
    zoomMode,
    xScaleType,
    yScaleType,
  ]);

  useEffect(() => {
    if (input.deferred || input.registry.getSnapshot() !== input.revision) return;
    const deliverOnce = <T extends Diagnostic>(
      list: readonly T[],
      keyOf: (diagnostic: T) => string = (diagnostic) =>
        `${diagnostic.code}:${(diagnostic as { readonly prop?: string }).prop}`,
    ): void => {
      for (const diagnostic of list) {
        const key = keyOf(diagnostic);
        if (delivered.current.has(key)) continue;
        delivered.current.add(key);
        deliver(diagnostic);
      }
    };

    deliverOnce(
      collectWiringDiagnostics({
        interactionScope: callbacks.current.interactionScope,
        interaction: callbacks.current.interaction,
        handlers: {
          oninspect: callbacks.current.oninspect,
          onselect: callbacks.current.onselect,
          onzoom: callbacks.current.onzoom,
          onlegendfocus: callbacks.current.onlegendfocus,
          onlegendfilter: callbacks.current.onlegendfilter,
        },
        capabilities: {
          inspect: input.inspectRequested,
          select: callbacks.current.select,
          zoom: callbacks.current.zoom,
          legendFocus: hasPlotLegendIntent({
            plotLayers: input.registry.layers,
            legendFocus: callbacks.current.legendFocus,
          }),
          legendFilter: hasPlotLegendFilterIntent({
            plotLayers: input.registry.layers,
            legendFilter: callbacks.current.legendFilter,
          }),
        },
      }),
    );
    deliverOnce(duplicateInspectCapabilityDiagnostics(input.inspectChildCount > 1));
    deliverOnce(droppedInspectIdentityDiagnostics(input.droppedPropIdentity));
    deliverOnce(collectCompositionDiagnostics(input.registry.layers), compositionAdvisoryDedupKey);

    if (input.config.inspect !== null && input.assembled !== null) {
      deliverOnce(
        collectInspectIntentDiagnostics(input.assembled.layers, input.config.inspect.mode, {
          crosshair: input.config.inspect.crosshair ?? null,
          discreteBandAxis:
            input.model?.scales.x.type === "band" || input.model?.scales.y.type === "band",
        }),
      );
    }
    if (input.config.inspect !== null && input.model !== null) {
      deliverOnce(
        inspectHighCardinalityDiagnostics({
          inspectEnabled: true,
          domainSizes: discreteColorFillDomainSizes(input.model.scales),
        }),
      );
    }
  }, [
    input.config,
    input.prepared,
    input.registry,
    input.revision,
    input.deferred,
    input.assembled,
    input.model,
    input.inspectRequested,
    input.inspectChildCount,
    input.droppedPropIdentity,
    input.props.interactionScope,
    input.props.interaction,
    input.props.oninspect,
    input.props.onselect,
    input.props.onzoom,
    input.props.onlegendfocus,
    input.props.onlegendfilter,
    input.props.select,
    input.props.zoom,
    input.props.legendFocus,
    input.props.legendFilter,
  ]);
}
