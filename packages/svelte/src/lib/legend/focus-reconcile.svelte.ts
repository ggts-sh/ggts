/**
 * Host-derived reconcile effects for the legend-focus controller.
 *
 * Delegates pure decisions to `@ggts-sh/core/interaction`.
 */
import {
  planLegendCommittedReconcile,
  planLegendFocusDisabledClear,
  planLegendRovingFocusSync,
  reconcileLegendPreview,
  samePropertyKeySet,
  type InteractiveLegendEntry,
  type LegendEntryAction,
  type LegendEntryIdentity,
  type LegendFocusEvent,
} from "@ggts-sh/core/interaction";

import type { PlotInteractionController } from "../interaction/controller.svelte.js";
import type { ScopedStore } from "../interaction/scoped-store.svelte.js";
import type { LegendEntryKeyAccess } from "./entry-key-index.svelte.js";

export type LegendFocusPreviewState = {
  action: LegendEntryAction;
  keys: readonly PropertyKey[];
} | null;

export type LegendFocusCommittedState = {
  identity: LegendEntryIdentity;
  keys: readonly PropertyKey[];
} | null;

export type LegendFocusReconcilePorts = {
  readonly entries: () => readonly InteractiveLegendEntry[];
  readonly entryKeys: () => LegendEntryKeyAccess;
  readonly root: () => HTMLElement | null;
  readonly interaction: () => PlotInteractionController | undefined;
  readonly legendFocusEnabled: () => boolean;
  readonly emphasisKeys: ScopedStore<readonly PropertyKey[]>;
  readonly rovingIndex: () => number;
  readonly setRovingIndex: (next: number) => void;
  readonly committed: () => LegendFocusCommittedState;
  readonly setCommitted: (next: LegendFocusCommittedState) => void;
  readonly preview: () => LegendFocusPreviewState;
  readonly setPreview: (next: LegendFocusPreviewState) => void;
  readonly emitLegendFocus: (event: LegendFocusEvent) => void;
  readonly previewLegend: (action: LegendEntryAction | null) => void;
};

/** Register the four reconcile effects synchronously during component init. */
export function installLegendFocusReconcileEffects(ports: LegendFocusReconcilePorts): void {
  $effect.pre(() => {
    const count = ports.entries().length;
    const active = document.activeElement;
    const focusedIndex =
      active instanceof HTMLElement &&
      active.matches("[data-gg-legend-target]") &&
      (ports.root()?.contains(active) ?? false)
        ? Number(active.dataset["index"])
        : null;
    const currentRoving = ports.rovingIndex();
    const plan = planLegendRovingFocusSync({
      currentRoving,
      entryCount: count,
      focusedIndex,
    });
    if (plan.nextIndex !== currentRoving) ports.setRovingIndex(plan.nextIndex);
    if (plan.type !== "refocus") return;
    const returnIndex = plan.returnIndex;
    queueMicrotask(() => {
      ports
        .root()
        ?.querySelector<HTMLElement>(`[data-gg-legend-target][data-index="${String(returnIndex)}"]`)
        ?.focus();
    });
  });

  $effect(() => {
    const committed = ports.committed();
    if (committed === null) return;
    const usesLocalEmphasis = ports.interaction() === undefined;
    const plan = planLegendCommittedReconcile({
      committed,
      entries: ports.entries(),
      keyIndex: ports.entryKeys().legendEntryKeyIndex,
      usesLocalEmphasis,
      localEmphasisCount: usesLocalEmphasis ? ports.emphasisKeys.value.length : 0,
    });
    switch (plan.type) {
      case "noop":
        return;
      case "clear-committed":
        ports.setCommitted(null);
        break;
      case "clear-committed-local-emit":
        ports.setCommitted(null);
        ports.emphasisKeys.clear("programmatic");
        ports.emitLegendFocus({
          type: "legend-focus",
          phase: "clear",
          source: "programmatic",
        });
        break;
    }
  });

  $effect(() => {
    const preview = ports.preview();
    if (preview === null) return;
    const next = reconcileLegendPreview({
      preview: { identity: preview.action.identity, keys: preview.keys },
      entries: ports.entries(),
      keyIndex: ports.entryKeys().legendEntryKeyIndex,
    });
    if (next === null) {
      ports.previewLegend(null);
      return;
    }
    if (samePropertyKeySet(next.keys, preview.keys)) return;
    ports.setPreview({
      action: { ...preview.action, identity: next.identity },
      keys: next.keys,
    });
  });

  $effect(() => {
    const usesLocalEmphasis = ports.interaction() === undefined;
    const plan = planLegendFocusDisabledClear({
      legendFocusEnabled: ports.legendFocusEnabled(),
      hasPreview: ports.preview() !== null,
      hasCommitted: ports.committed() !== null,
      hasLocalEmphasis: usesLocalEmphasis && ports.emphasisKeys.value.length > 0,
      usesLocalEmphasis,
    });
    switch (plan.type) {
      case "noop":
        return;
      case "clear-host":
        ports.setPreview(null);
        ports.setCommitted(null);
        break;
      case "clear-host-local":
        ports.setPreview(null);
        ports.setCommitted(null);
        ports.emphasisKeys.clear("programmatic");
        break;
    }
  });
}
