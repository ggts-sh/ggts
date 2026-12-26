/**
 * Legend-focus controller for GGPlot.
 *
 * Owns chart-local emphasis, preview/commit state, roving/touch suppress
 * flags, and DOM handlers. Delegates pure decisions and event construction to
 * `@ggts-sh/core/interaction`.
 */
import type { CellValue, RenderModel } from "@ggts-sh/core";
import {
  buildInteractiveLegendEntries,
  createLegendMarkPreview,
  findLegendPressedIdentity,
  legendFocusChangeEvent,
  moveLegendRovingIndex,
  NO_EMPHASIS,
  resolveLegendClearControlSource,
  resolveLegendClickAction,
  resolveLegendCommitAction,
  resolveLegendEmphasisKeys,
  resolveLegendKeyAction,
  resolveLegendPointerUpAction,
  resolveLegendPreviewDismissAction,
  resolveLegendPreviewKeysDecision,
  samePropertyKeySet,
  shouldClearLegendPreviewOnBlur,
  shouldEmitLegendFocusClear,
  type InteractiveLegendEntry,
  type InteractionSource,
  type LegendEntryAction,
  type LegendEntryIdentity,
  type LegendFocusEvent,
  type PlotInspectionChange,
  type PlotInteractionEvent,
  type PlotInteractionScope,
} from "@ggts-sh/core/interaction";

import { legendFocusAnnouncement } from "../assembly/labels.js";
import type { PlotInteractionController } from "../interaction/controller.svelte.js";
import { createScopedStore } from "../interaction/scoped-store.svelte.js";
import type { LegendEntryKeyAccess } from "./entry-key-index.svelte.js";
import {
  installLegendFocusReconcileEffects,
  type LegendFocusCommittedState,
  type LegendFocusPreviewState,
} from "./focus-reconcile.svelte.js";

export type LegendFocusStateDeps = {
  interaction: () => PlotInteractionController | undefined;
  resolvedInteractionScope: () => PlotInteractionScope;
  legendFocusEnabled: () => boolean;
  legendFocusPreviewEnabled: () => boolean;
  root: () => HTMLDivElement | null;
  entryKeys: () => LegendEntryKeyAccess;
  entries: () => readonly InteractiveLegendEntry[];
  pressed: () => LegendEntryIdentity | null;
  onlegendfocus: () => ((event: LegendFocusEvent) => void) | undefined;
  oninteraction: () =>
    | ((event: PlotInteractionEvent<Record<string, CellValue>>) => void)
    | undefined;
  announce: (message: string) => void;
};

export type LegendFocusState = {
  readonly effectiveEmphasisKeys: readonly PropertyKey[];
  readonly previewIdentity: LegendEntryIdentity | null;
  readonly rovingIndex: number;
  computeInteractiveEntries(model: RenderModel | null): InteractiveLegendEntry[];
  computeLegendPressed(model: RenderModel | null): LegendEntryIdentity | null;
  computeMarkPreviewIdentity(
    inspection: PlotInspectionChange<Record<string, CellValue>, PropertyKey> | null,
    model: RenderModel | null,
  ): LegendEntryIdentity | null;
  onPreviewIndex(index: number): void;
  onPreviewClear(): void;
  onLegendFocus(index: number): void;
  onLegendKeydown(event: KeyboardEvent, index: number): void;
  onLegendPointerDown(event: PointerEvent, index: number): void;
  onLegendPointerUp(event: PointerEvent, index: number): void;
  onLegendClick(event: MouseEvent, index: number): void;
  onLegendBlur(event: FocusEvent): void;
  clearLegendFromControl(event: MouseEvent): void;
  setTouchIndexCleared(): void;
  setClearPointerType(type: string | null): void;
  installHostDerivedEffects(): void;
};

/**
 * Create the legend-focus controller. Call `installHostDerivedEffects` after
 * host entry/pressed deriveds exist.
 */
export function createLegendFocusState(deps: LegendFocusStateDeps): LegendFocusState {
  const emphasisKeys = createScopedStore<readonly PropertyKey[]>({
    initial: NO_EMPHASIS,
    controller: deps.interaction,
    scope: deps.resolvedInteractionScope,
    read: (controller, scope) => controller.emphasized(scope),
    write: (controller, next, scope, source) => {
      const transition = controller.setEmphasis(next, { scope, source });
      if (transition === null) return null;
      return {
        value:
          transition.snapshot.emphases.find((emphasis) => emphasis.scope === scope.keys)?.keys ??
          [],
      };
    },
    clearShared: (controller, scope, source) =>
      controller.clearEmphasis({ scope, source }) !== null,
    same: samePropertyKeySet,
  });
  let legendPreview = $state.raw<LegendFocusPreviewState>(null);
  let legendCommitted = $state.raw<LegendFocusCommittedState>(null);
  let legendRovingIndex = $state(0);
  let legendTouchIndex = -1;
  let legendClearPointerType: string | null = null;
  let suppressLegendClick = false;
  let suppressLegendFocusPreview = false;

  const effectiveEmphasisKeys: readonly PropertyKey[] = $derived.by(() => {
    const baseKeys = emphasisKeys.value;
    return resolveLegendEmphasisKeys({
      legendFocusEnabled: deps.legendFocusEnabled(),
      previewKeys: legendPreview?.keys ?? null,
      controllerKeys: deps.interaction() === undefined ? null : baseKeys,
      localKeys: baseKeys,
    });
  });

  function emitLegendFocus(event: LegendFocusEvent): void {
    deps.announce(legendFocusAnnouncement(event));
    deps.onlegendfocus()?.(event);
    deps.oninteraction()?.(event);
  }

  function previewLegend(action: LegendEntryAction | null): void {
    if (action === null) {
      const dismiss = resolveLegendPreviewDismissAction(
        legendPreview?.action.source ?? null,
        emphasisKeys.value.length === 0,
      );
      if (dismiss.type === "none") return;
      legendPreview = null;
      if (dismiss.type === "clear-and-emit")
        emitLegendFocus({ type: "legend-focus", phase: "clear", source: dismiss.source });
      return;
    }
    const decision = resolveLegendPreviewKeysDecision(
      deps.entryKeys().keysForLegend(action),
      action.source,
    );
    if (decision.type === "clear") {
      previewLegend(null);
      return;
    }
    legendPreview = { action, keys: decision.keys };
    emitLegendFocus(
      legendFocusChangeEvent({
        state: "transient",
        source: decision.source,
        identity: action.identity,
        entry: action.entry,
        keys: decision.keys,
      }),
    );
  }

  function clearLegendFocus(source: InteractionSource): void {
    const emitClear = shouldEmitLegendFocusClear(
      legendPreview !== null,
      legendCommitted !== null,
      effectiveEmphasisKeys.length,
    );
    legendPreview = null;
    legendCommitted = null;
    emphasisKeys.clear(source);
    if (emitClear) emitLegendFocus({ type: "legend-focus", phase: "clear", source });
  }

  function clearLegendFromControl(event: MouseEvent): void {
    const returnTarget = deps
      .root()
      ?.querySelector<HTMLElement>(".gg-legend-target[aria-pressed='true']");
    const source = resolveLegendClearControlSource(event.detail, legendClearPointerType);
    legendClearPointerType = null;
    clearLegendFocus(source);
    queueMicrotask(() => {
      if (returnTarget === null || returnTarget === undefined) return;
      suppressLegendFocusPreview = true;
      returnTarget.focus();
      suppressLegendFocusPreview = false;
    });
  }

  function computeInteractiveEntries(model: RenderModel | null): InteractiveLegendEntry[] {
    if (model === null || !deps.legendFocusEnabled()) return [];
    return buildInteractiveLegendEntries(model.scene.legends);
  }

  function computeLegendPressed(model: RenderModel | null): LegendEntryIdentity | null {
    const keys = emphasisKeys.value;
    if (keys.length === 0 || model === null) return null;
    return findLegendPressedIdentity({
      keys,
      entries: buildInteractiveLegendEntries(model.scene.legends),
      keyIndex: deps.entryKeys().legendEntryKeyIndex,
      committed: legendCommitted,
    });
  }

  const markPreview = createLegendMarkPreview();

  function computeMarkPreviewIdentity(
    inspection: PlotInspectionChange<Record<string, CellValue>, PropertyKey> | null,
    model: RenderModel | null,
  ): LegendEntryIdentity | null {
    if (inspection === null) return null;
    if (!deps.legendFocusEnabled() || !deps.legendFocusPreviewEnabled()) return null;
    const keyIndex = () => deps.entryKeys().legendEntryKeyIndex;
    return markPreview(inspection, deps.entries(), keyIndex, model);
  }

  function commitLegend(action: LegendEntryAction): void {
    const keys = deps.entryKeys().keysForLegend(action);
    const commit = resolveLegendCommitAction({
      pressed: deps.pressed(),
      identity: action.identity,
      keyCount: keys.length,
      entrySource: action.source,
    });
    switch (commit.type) {
      case "toggle-clear":
        clearLegendFocus(commit.source);
        break;
      case "ignore":
        break;
      case "commit":
        legendPreview = null;
        legendCommitted = { identity: action.identity, keys };
        emphasisKeys.set(keys, commit.source);
        emitLegendFocus(
          legendFocusChangeEvent({
            state: "committed",
            source: commit.source,
            identity: action.identity,
            entry: action.entry,
            keys,
          }),
        );
        break;
    }
  }

  function legendAction(
    index: number,
    source: LegendEntryAction["source"],
  ): LegendEntryAction | null {
    const target = deps.entries()[index];
    return target === undefined ? null : { identity: target.identity, entry: target.entry, source };
  }

  function previewLegendIndex(index: number, source: "pointer" | "focus"): void {
    if (!deps.legendFocusPreviewEnabled()) return;
    previewLegend(legendAction(index, source));
  }

  function onLegendFocus(index: number): void {
    if (suppressLegendFocusPreview) return;
    previewLegendIndex(index, "focus");
  }

  function moveLegendFocus(index: number, key: string): void {
    const next = moveLegendRovingIndex(index, key, deps.entries().length);
    legendRovingIndex = next;
    deps
      .root()
      ?.querySelector<HTMLElement>(`[data-gg-legend-target][data-index="${String(next)}"]`)
      ?.focus();
  }

  function onLegendKeydown(event: KeyboardEvent, index: number): void {
    const { action, preventDefault } = resolveLegendKeyAction(event.key);
    if (preventDefault) event.preventDefault();
    switch (action.type) {
      case "move":
        moveLegendFocus(index, action.key);
        break;
      case "commit": {
        const next = legendAction(index, "keyboard");
        if (next !== null) commitLegend(next);
        break;
      }
      case "clear":
        clearLegendFocus("keyboard");
        break;
      case "none":
        break;
    }
  }

  function onLegendPointerDown(event: PointerEvent, index: number): void {
    if (event.pointerType === "touch") legendTouchIndex = index;
  }

  function onLegendPointerUp(event: PointerEvent, index: number): void {
    const resolved = resolveLegendPointerUpAction(event.pointerType, index, legendTouchIndex);
    if (resolved.type !== "touch-commit") return;
    legendTouchIndex = -1;
    suppressLegendClick = true;
    const next = legendAction(index, "touch");
    if (next !== null) commitLegend(next);
  }

  function onLegendClick(event: MouseEvent, index: number): void {
    const resolved = resolveLegendClickAction(suppressLegendClick, event.detail);
    if (resolved.type === "suppress") {
      suppressLegendClick = false;
      return;
    }
    const next = legendAction(index, resolved.source);
    if (next !== null) commitLegend(next);
  }

  function onLegendBlur(event: FocusEvent): void {
    if (!shouldClearLegendPreviewOnBlur(event.relatedTarget, deps.root())) return;
    previewLegend(null);
  }

  function setTouchIndexCleared(): void {
    legendTouchIndex = -1;
  }

  function setClearPointerType(type: string | null): void {
    legendClearPointerType = type;
  }

  function onPreviewIndex(index: number): void {
    previewLegendIndex(index, "pointer");
  }

  function onPreviewClear(): void {
    previewLegend(null);
  }

  function installHostDerivedEffects(): void {
    installLegendFocusReconcileEffects({
      entries: deps.entries,
      entryKeys: deps.entryKeys,
      root: deps.root,
      interaction: deps.interaction,
      legendFocusEnabled: deps.legendFocusEnabled,
      emphasisKeys,
      rovingIndex: () => legendRovingIndex,
      setRovingIndex: (next) => {
        legendRovingIndex = next;
      },
      committed: () => legendCommitted,
      setCommitted: (next) => {
        legendCommitted = next;
      },
      preview: () => legendPreview,
      setPreview: (next) => {
        legendPreview = next;
      },
      emitLegendFocus,
      previewLegend,
    });
  }

  return {
    get effectiveEmphasisKeys() {
      return effectiveEmphasisKeys;
    },
    get previewIdentity() {
      return legendPreview?.action.identity ?? null;
    },
    get rovingIndex() {
      return legendRovingIndex;
    },
    computeInteractiveEntries,
    computeLegendPressed,
    computeMarkPreviewIdentity,
    onPreviewIndex,
    onPreviewClear,
    onLegendFocus,
    onLegendKeydown,
    onLegendPointerDown,
    onLegendPointerUp,
    onLegendClick,
    onLegendBlur,
    clearLegendFromControl,
    setTouchIndexCleared,
    setClearPointerType,
    installHostDerivedEffects,
  };
}
