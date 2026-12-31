import { useEffect, useMemo, useRef, useState } from "react";
import {
  filterEntriesByChannels,
  legendMatchesChannels,
  type ResolvedLegendCapabilities,
} from "@ggts-sh/compose/internal";
import {
  buildInteractiveLegendEntries,
  buildLegendEntryKeyIndexForPlot,
  createLegendMarkPreview,
  findLegendPressedIdentity,
  legendFocusChangeEvent,
  moveLegendRovingIndex,
  NO_EMPHASIS,
  planLegendCommittedReconcile,
  planLegendFocusDisabledClear,
  planLegendRovingFocusSync,
  reconcileLegendPreview,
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
  type PlotInteractionScope,
} from "@ggts-sh/core/interaction";
import type { CellValue, RenderModel } from "@ggts-sh/core";
import type { RefObject } from "react";

import { useHostLayoutEffect } from "./host-effect.js";
import { NO_KEYS } from "./plot-inputs.js";
import { legendFocusAnnouncement, useStableKeys } from "./plot-legends.js";
import type { GGPlotProps } from "./plot-props.js";

type LegendPreviewState = {
  readonly action: LegendEntryAction;
  readonly keys: readonly PropertyKey[];
} | null;

type LegendCommittedState = {
  readonly identity: LegendEntryIdentity;
  readonly keys: readonly PropertyKey[];
} | null;

const NO_ENTRIES: readonly InteractiveLegendEntry[] = [];

export function usePlotLegendFocus(input: {
  model: RenderModel | null;
  marksEpoch: object | null;
  root: RefObject<HTMLDivElement | null>;
  capability: ResolvedLegendCapabilities["focus"];
  props: GGPlotProps;
  scope: PlotInteractionScope;
  keyForRow: (index: number) => PropertyKey | null;
  inspection: PlotInspectionChange<Record<string, CellValue>, PropertyKey> | null;
  deferred: boolean;
  announce: (message: string) => void;
}) {
  const { model, root, capability, props, scope, keyForRow, inspection, deferred, announce } =
    input;
  const callbacks = useRef(props);
  callbacks.current = props;
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [committed, setCommitted] = useState<LegendCommittedState>(null);
  const committedRef = useRef<LegendCommittedState>(null);
  committedRef.current = committed;
  const [preview, setPreview] = useState<LegendPreviewState>(null);
  const previewRef = useRef<LegendPreviewState>(null);
  previewRef.current = preview;
  const [rovingIndex, setRovingIndex] = useState(0);
  const rovingRef = useRef(0);
  rovingRef.current = rovingIndex;

  const touchIndexRef = useRef(-1);
  const clearPointerTypeRef = useRef<string | null>(null);
  const suppressClickRef = useRef(false);
  const suppressFocusPreviewRef = useRef(false);
  const focusedTargetIndexRef = useRef<number | null>(null);
  const prevEntryCountRef = useRef(0);
  const refocusGenRef = useRef(0);

  const focusEnabled = capability.configInput !== false;
  const previewEnabled =
    focusEnabled &&
    !(typeof capability.configInput === "object" && capability.configInput.preview === false);
  const hasController = props.interaction !== undefined;

  const allEntries = useMemo(
    () => (model === null ? NO_ENTRIES : buildInteractiveLegendEntries(model.scene.legends)),
    [model],
  );
  const focusEntries = useMemo(
    () => (focusEnabled ? filterEntriesByChannels(allEntries, capability.channels) : NO_ENTRIES),
    [allEntries, focusEnabled, capability.channels],
  );

  // Lazy key index: reads marks only on first legend target use or ambiguous mark preview.
  const keyIndexBuilder = useMemo(() => {
    let index: ReturnType<typeof buildLegendEntryKeyIndexForPlot> | undefined;
    return (current: RenderModel | null) =>
      (index ??= buildLegendEntryKeyIndexForPlot({
        model: focusEntries.length === 0 ? null : current,
        semanticKey: keyForRow,
      }));
  }, [input.marksEpoch, keyForRow, focusEntries.length, model?.scene.legends]);
  const keyIndex = () => keyIndexBuilder(model);

  const markPreview = useMemo(() => createLegendMarkPreview(), []);
  const markPreviewIdentity = useMemo(
    () =>
      previewEnabled && inspection !== null
        ? markPreview(inspection, focusEntries, keyIndex, model)
        : null,
    [previewEnabled, markPreview, inspection, focusEntries, keyIndexBuilder, model],
  );

  const rawControllerKeys = deferred ? undefined : props.interaction?.emphasized(scope);
  const stableControllerKeys = useStableKeys(rawControllerKeys ?? NO_KEYS);
  const localKeys = committed?.keys ?? NO_EMPHASIS;
  const emphasis = resolveLegendEmphasisKeys(
    focusEnabled,
    preview?.keys ?? null,
    hasController ? stableControllerKeys : null,
    localKeys,
  );
  const pressedKeys = hasController ? stableControllerKeys : localKeys;

  const pressedIdentity = useMemo(() => {
    if (pressedKeys.length === 0 || model === null) return null;
    return findLegendPressedIdentity({
      keys: pressedKeys,
      entries: allEntries,
      keyIndex: keyIndex(),
      committed,
    });
  }, [pressedKeys, model, allEntries, keyIndexBuilder, committed]);

  const writePreview = (next: LegendPreviewState) => {
    previewRef.current = next;
    setPreview(next);
  };
  const writeCommitted = (next: LegendCommittedState) => {
    committedRef.current = next;
    setCommitted(next);
  };
  const emit = (event: LegendFocusEvent) => {
    announce(legendFocusAnnouncement(event));
    callbacks.current.onlegendfocus?.(event);
    callbacks.current.oninteraction?.(event);
  };

  const previewLegend = (action: LegendEntryAction | null) => {
    if (action === null) {
      const liveController = callbacks.current.interaction;
      const emphasisEmpty =
        liveController === undefined
          ? (committedRef.current?.keys.length ?? 0) === 0
          : liveController.emphasized(scope).length === 0;
      const dismiss = resolveLegendPreviewDismissAction(
        previewRef.current?.action.source ?? null,
        emphasisEmpty,
      );
      if (dismiss.type === "none") return;
      writePreview(null);
      if (dismiss.type === "clear-and-emit") {
        emit({ type: "legend-focus", phase: "clear", source: dismiss.source });
      }
      return;
    }
    const decision = resolveLegendPreviewKeysDecision(
      keyIndex().keysFor(action.identity),
      action.source,
    );
    if (decision.type === "clear") {
      previewLegend(null);
      return;
    }
    writePreview({ action, keys: decision.keys });
    emit(
      legendFocusChangeEvent({
        state: "transient",
        source: decision.source,
        identity: action.identity,
        entry: action.entry,
        keys: decision.keys,
      }),
    );
  };

  const clearLegendFocus = (source: InteractionSource = "programmatic") => {
    const emitClear = shouldEmitLegendFocusClear(
      previewRef.current !== null,
      committedRef.current !== null,
      emphasis.length,
    );
    writePreview(null);
    writeCommitted(null);
    callbacks.current.interaction?.clearEmphasis({ scope, source });
    if (emitClear) emit({ type: "legend-focus", phase: "clear", source });
  };

  const commitLegend = (action: LegendEntryAction) => {
    const keys = keyIndex().keysFor(action.identity);
    const commit = resolveLegendCommitAction(
      pressedIdentity,
      action.identity,
      keys.length,
      action.source,
    );
    switch (commit.type) {
      case "toggle-clear":
        clearLegendFocus(commit.source);
        break;
      case "ignore":
        break;
      case "commit":
        writePreview(null);
        writeCommitted({ identity: action.identity, keys });
        callbacks.current.interaction?.setEmphasis(keys, { scope, source: commit.source });
        emit(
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
  };

  const legendAction = (
    index: number,
    source: LegendEntryAction["source"],
  ): LegendEntryAction | null => {
    const target = focusEntries[index];
    if (target === undefined || !legendMatchesChannels(target.legend, capability.channels)) {
      return null;
    }
    return { identity: target.identity, entry: target.entry, source };
  };

  const previewIndex = (index: number, source: "pointer" | "focus") => {
    if (!previewEnabled) return;
    previewLegend(legendAction(index, source));
  };

  useHostLayoutEffect(() => {
    const prevCount = prevEntryCountRef.current;
    prevEntryCountRef.current = focusEntries.length;
    if (deferred) return;
    const active = document.activeElement;
    const domFocusedIndex =
      active instanceof HTMLElement &&
      active.matches("[data-gg-legend-target]") &&
      (root.current?.contains(active) ?? false)
        ? Number(active.dataset["index"])
        : null;
    // React removes a shrunk target node before layout effects run, moving focus to body.
    const focusedIndex =
      domFocusedIndex ??
      (focusEntries.length < prevCount && (active === document.body || active === null)
        ? focusedTargetIndexRef.current
        : null);
    const plan = planLegendRovingFocusSync(rovingRef.current, focusEntries.length, focusedIndex);
    if (plan.nextIndex !== rovingRef.current) {
      rovingRef.current = plan.nextIndex;
      setRovingIndex(plan.nextIndex);
    }
    if (plan.type !== "refocus") return;
    const returnIndex = plan.returnIndex;
    focusedTargetIndexRef.current = returnIndex;
    refocusGenRef.current += 1;
    const gen = refocusGenRef.current;
    queueMicrotask(() => {
      if (!mountedRef.current || refocusGenRef.current !== gen) return;
      root.current
        ?.querySelector<HTMLElement>(`[data-gg-legend-target][data-index="${String(returnIndex)}"]`)
        ?.focus();
    });
  }, [focusEntries.length, deferred]);

  useEffect(() => {
    if (deferred || committedRef.current === null) return;
    const plan = planLegendCommittedReconcile(
      committedRef.current,
      focusEntries,
      keyIndex(),
      !hasController,
      hasController ? 0 : committedRef.current.keys.length,
    );
    switch (plan.type) {
      case "noop":
        return;
      case "clear-committed":
        writeCommitted(null);
        break;
      case "clear-committed-local-emit":
        writeCommitted(null);
        emit({ type: "legend-focus", phase: "clear", source: "programmatic" });
        break;
    }
  }, [model, focusEntries, keyIndexBuilder, deferred, hasController]);

  useEffect(() => {
    if (deferred || previewRef.current === null) return;
    const current = previewRef.current;
    const next = reconcileLegendPreview(
      { identity: current.action.identity, keys: current.keys },
      focusEntries,
      keyIndex(),
    );
    if (next === null) {
      previewLegend(null);
      return;
    }
    if (samePropertyKeySet(next.keys, current.keys)) return;
    writePreview({
      action: { ...current.action, identity: next.identity },
      keys: next.keys,
    });
  }, [model, focusEntries, keyIndexBuilder, deferred]);

  useEffect(() => {
    if (deferred) return;
    const plan = planLegendFocusDisabledClear(
      focusEnabled,
      previewRef.current !== null,
      committedRef.current !== null,
      !hasController && (committedRef.current?.keys.length ?? 0) > 0,
      !hasController,
    );
    if (plan.type === "noop") return;
    writePreview(null);
    writeCommitted(null);
  }, [focusEnabled, deferred, hasController]);

  return {
    focusEnabled,
    emphasis,
    focusEntries,
    previewIdentity: preview?.action.identity ?? markPreviewIdentity,
    pressedIdentity,
    rovingIndex,
    onPreviewIndex: (index: number) => {
      previewIndex(index, "pointer");
    },
    onPreviewClear: () => {
      previewLegend(null);
    },
    onPointerDown: (event: { readonly pointerType: string }, index: number) => {
      if (event.pointerType === "touch") touchIndexRef.current = index;
      else suppressClickRef.current = false;
    },
    onPointerUp: (event: { readonly pointerType: string }, index: number) => {
      const resolved = resolveLegendPointerUpAction(
        event.pointerType,
        index,
        touchIndexRef.current,
      );
      if (resolved.type !== "touch-commit") return;
      touchIndexRef.current = -1;
      suppressClickRef.current = true;
      const next = legendAction(index, "touch");
      if (next !== null) commitLegend(next);
    },
    onPointerCancel: () => {
      touchIndexRef.current = -1;
    },
    onFocus: (index: number) => {
      focusedTargetIndexRef.current = index;
      if (suppressFocusPreviewRef.current) return;
      previewIndex(index, "focus");
    },
    onBlur: (event: { readonly relatedTarget: EventTarget | null }) => {
      if (!shouldClearLegendPreviewOnBlur(event.relatedTarget, root.current)) return;
      if (event.relatedTarget === null) {
        const gen = refocusGenRef.current;
        queueMicrotask(() => {
          if (
            mountedRef.current &&
            refocusGenRef.current === gen &&
            (document.activeElement === document.body || document.activeElement === null)
          ) {
            focusedTargetIndexRef.current = null;
          }
        });
      } else {
        focusedTargetIndexRef.current = null;
      }
      previewLegend(null);
    },
    onClick: (event: { readonly detail: number }, index: number) => {
      const resolved = resolveLegendClickAction(suppressClickRef.current, event.detail);
      if (resolved.type === "suppress") {
        suppressClickRef.current = false;
        return;
      }
      const next = legendAction(index, resolved.source);
      if (next !== null) commitLegend(next);
    },
    onKeyDown: (
      event: { readonly key: string; readonly preventDefault: () => void },
      index: number,
    ) => {
      const { action, preventDefault } = resolveLegendKeyAction(event.key);
      if (preventDefault) event.preventDefault();
      switch (action.type) {
        case "move": {
          const next = moveLegendRovingIndex(index, action.key, focusEntries.length);
          rovingRef.current = next;
          setRovingIndex(next);
          root.current
            ?.querySelector<HTMLElement>(`[data-gg-legend-target][data-index="${String(next)}"]`)
            ?.focus();
          break;
        }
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
    },
    onClearPointerDown: (pointerType: string) => {
      clearPointerTypeRef.current = pointerType;
    },
    onClearPointerCancel: () => {
      clearPointerTypeRef.current = null;
    },
    onClearClick: (event: { readonly detail: number }) => {
      const returnTarget = root.current?.querySelector<HTMLElement>(
        ".gg-legend-target[aria-pressed='true']",
      );
      const source = resolveLegendClearControlSource(event.detail, clearPointerTypeRef.current);
      clearPointerTypeRef.current = null;
      clearLegendFocus(source);
      queueMicrotask(() => {
        if (!mountedRef.current || returnTarget === null || returnTarget === undefined) return;
        suppressFocusPreviewRef.current = true;
        returnTarget.focus();
        suppressFocusPreviewRef.current = false;
      });
    },
  };
}
