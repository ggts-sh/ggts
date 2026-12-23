/**
 * Interval-selection controller extracted from GGPlot for S5.
 *
 * Owns committedInterval / committedIntervalRecord, the interval ScopedStore
 * (local vs controller records), construction-time deriveds
 * (effectiveIntervals, effectiveIntervalKeys), the interval-reconcile effect,
 * and the public clear/commit methods.
 *
 * The host constructs semantic-key resolution before this factory
 * (construction-order convention; deriveds are lazy at the 5.33.1 floor, so
 * interval projection evaluates on first read, not at construction).
 */
import { encodeKey } from "@ggts-sh/core";

import type { InteractionContext } from "../interaction/interaction-context.svelte.js";
import type {
  InteractionSource,
  IntervalSelection,
  PlotInteractionInterval,
  PlotSelection,
  SemanticIntervalAxis,
} from "../interaction/interaction.js";
import { createIntervalScopedStore } from "../interaction/scoped-store.svelte.js";
import { clearIntervalSelectionEvent, persistentSelectionOrNull } from "./interval.js";
import {
  consumeIntervalKeys,
  sameIntervalRecord,
  type IntervalConsumptionCandidate,
} from "./consumption.js";
import { semanticAxisFromBounds } from "./precise-bounds.js";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/**
 * Interval-specific ports beyond the shared InteractionContext. Sibling
 * controllers are wired by the assembly (interaction-states.svelte.ts).
 */
export type IntervalStateOptions = {
  /**
   * Deferred semantic Candidate view for non-union interval consumption.
   * Projection ownership stays outside interval behavior.
   */
  readonly consumptionCandidates: () => readonly IntervalConsumptionCandidate<PropertyKey>[];
  /** Selection controller write path (stable fn). */
  readonly emitSelection: (event: PlotSelection) => void;
};

export type IntervalState = {
  readonly committedInterval: IntervalSelection | null;
  readonly effectiveIntervals: readonly PlotInteractionInterval<PropertyKey>[];
  readonly effectiveIntervalKeys: readonly PropertyKey[];
  clearIntervalSelection(source: InteractionSource): void;
  /**
   * Brush select-end: commit writes (committedInterval + conditional record)
   * then emit. Snapshots `selectConfig()?.persistent` once. Always emits the
   * end event (including non-persistent) so callers need no post-hook emit.
   */
  finishBrushSelect(eventValue: IntervalSelection, source: InteractionSource): void;
};

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

/**
 * Create the interval-selection controller. The reconcile effect registers at
 * construction (original host position relative to runtime model effects).
 */
export function createIntervalState(
  context: InteractionContext,
  options: IntervalStateOptions,
): IntervalState {
  let committedInterval = $state.raw<IntervalSelection | null>(null);
  // Semantic snapshot of the record backing `committedInterval`, so external
  // same-panel replacements are detected by content, not just presence.
  let committedIntervalRecord = $state.raw<PlotInteractionInterval<PropertyKey> | null>(null);
  const committedIntervals = createIntervalScopedStore({
    controller: context.interaction,
    scope: context.resolvedInteractionScope,
  });

  const effectiveIntervals = $derived(committedIntervals.value);

  const effectiveIntervalKeys: readonly PropertyKey[] = $derived.by(() => {
    const model = context.model();
    if (model === null || effectiveIntervals.length === 0) return [];
    // Union consumes only stored record keys, and this derived re-runs on
    // every controller revision — skip the O(candidates) semantic projection
    // whenever the preset never reads it.
    const preset = effectiveIntervals[0]?.preset;
    if (preset === "union")
      return consumeIntervalKeys({
        records: effectiveIntervals,
        panels: model.scene.panels,
        candidates: [],
      });
    return consumeIntervalKeys({
      records: effectiveIntervals,
      panels: model.scene.panels,
      candidates: options.consumptionCandidates(),
    });
  });

  // A shared controller can clear or replace this chart's interval from
  // outside (a linked plot, programmatic reconcile). The local pixel
  // rectangle must not outlive its semantic record — including a same-panel
  // record whose domains or keys were replaced under it.
  $effect(() => {
    const current = committedInterval;
    if (current === null) return;
    const record = effectiveIntervals.find((candidate) => candidate.panelId === current.panelId);
    if (
      record !== undefined &&
      (committedIntervalRecord === null || sameIntervalRecord(committedIntervalRecord, record))
    )
      return;
    committedInterval = null;
    committedIntervalRecord = null;
  });

  function clearIntervalSelection(source: InteractionSource): void {
    const current = committedInterval;
    if (current === null && effectiveIntervals.length === 0) return;
    committedIntervals.clear(source);
    const event = clearIntervalSelectionEvent(
      current ?? {
        mode: context.selectConfig()?.mode ?? "xy",
        panelId: null,
        pixels: { x0: 0, y0: 0, x1: 0, y1: 0 },
      },
      source,
    );
    committedInterval = null;
    committedIntervalRecord = null;
    options.emitSelection(event);
  }

  function semanticAxis(
    panelId: string,
    axis: "x" | "y",
    axisBounds: readonly [unknown, unknown] | undefined,
  ): SemanticIntervalAxis | undefined {
    if (axisBounds === undefined || context.model() === null) return undefined;
    const viewportPanel = context.model()!.viewport.panel(panelId);
    if (viewportPanel === null) return undefined;
    const scale = viewportPanel.axisEditModel(axis);
    if (scale.kind === "band") {
      const values = scale.slice(axisBounds);
      if (values === undefined) return undefined;
      return Object.freeze({
        kind: "band",
        values: Object.freeze(values.map((value) => encodeKey(value))),
      });
    }
    return semanticAxisFromBounds(scale.type, scale.transform, [
      Number(axisBounds[0]),
      Number(axisBounds[1]),
    ]);
  }

  function commitIntervalSelection(event: IntervalSelection, source: InteractionSource): void {
    const targetPanelId = event.panelId;
    if (targetPanelId === null || context.model() === null) return;
    const model = context.model()!;
    if (model.viewport.panel(targetPanelId) === null) return;
    const x = semanticAxis(targetPanelId, "x", event.domain.x);
    const y = semanticAxis(targetPanelId, "y", event.domain.y);
    // An empty facet panel trains no band domain, so no semantic axis
    // survives the selection mode. The controller rejects axis-less
    // intervals (TypeError) — treat the brush as an empty selection.
    if (x === undefined && y === undefined) return;
    const record: PlotInteractionInterval<PropertyKey> = Object.freeze({
      panelId: targetPanelId,
      preset: context.selectConfig()?.preset ?? "independent",
      domains: Object.freeze({
        ...(x !== undefined && { x }),
        ...(y !== undefined && { y }),
      }),
      keys: Object.freeze([...event.keys]),
    });
    committedIntervalRecord = record;
    committedIntervals.upsert(record, source);
  }

  function finishBrushSelect(eventValue: IntervalSelection, source: InteractionSource): void {
    // Snapshot once (drift-safe under reactive selectConfig replacement).
    const persistent = context.selectConfig()?.persistent;
    committedInterval = persistentSelectionOrNull(persistent, eventValue);
    // TRUTHY guard — untyped JS consumers may pass truthy non-boolean
    // `persistent` values, which the config normalizer forwards unchanged.
    // `?? false` only maps nullish (already falsy) values, so runtime
    // truthiness is identical.
    if (persistent ?? false) commitIntervalSelection(eventValue, source);
    // Emit after writes so listeners observe committed state (load-bearing).
    options.emitSelection(eventValue);
  }

  return {
    get committedInterval() {
      return committedInterval;
    },
    get effectiveIntervals() {
      return effectiveIntervals;
    },
    get effectiveIntervalKeys() {
      return effectiveIntervalKeys;
    },
    clearIntervalSelection,
    finishBrushSelect,
  };
}
