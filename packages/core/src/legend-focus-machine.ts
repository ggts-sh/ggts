/**
 * Pure legend-focus state machine transitions, event builders, reconcile plans,
 * implicit colorsteps mark-preview gating, and DOM event routing.
 *
 * Hosts own reactive storage, DOM listeners, focus moves, announcements, and
 * callback dispatch. Uses `readonly` TypeScript types with no runtime freezing.
 */
import type { ResolvedInteractionConfig } from "./interaction-options.js";
import type { InteractionSource, LegendFocusChange } from "./interaction-types.js";
import type { LegendChannelSet } from "./legend-capability.js";
import {
  buildInteractiveLegendEntries,
  clampLegendRovingIndex,
  legendInteractionSource,
  sameLegendEntryIdentity,
  samePropertyKeySet,
  type InteractiveLegendEntry,
  type LegendEntryIdentity,
  type LegendEntryKeyIndex,
  type LegendInteractionSource,
} from "./legend-focus.js";
import type { SceneLegend, SceneLegendEntry } from "./scene.js";
import type { CellValue } from "./table.js";

/** Shared empty emphasis key array (immutable by TypeScript contract). */
export const NO_EMPHASIS: readonly PropertyKey[] = [];

/** Implicit preview-only inspect config when focusing a stepped legend without explicit inspect. */
export const IMPLICIT_STEPS_INSPECT_CONFIG: Omit<
  NonNullable<ResolvedInteractionConfig["inspect"]>,
  "content"
> = {
  mode: "exact",
  pin: true,
  maxDistance: 24,
  contentMode: "informational",
  muteSiblings: false,
  tooltipTotal: "auto",
  tooltip: false,
  crosshair: "none",
};

/**
 * True when any focused `steps` legend matching `channels` should enable
 * implicit exact mark-to-legend hover preview (no tooltip or crosshair).
 */
export function hasImplicitStepsPreviewLegend(
  legendFocusEnabled: boolean,
  legendFocusPreviewEnabled: boolean,
  hasExplicitInspect: boolean,
  legends: readonly SceneLegend[],
  channels: LegendChannelSet,
): boolean {
  if (hasExplicitInspect || !legendFocusEnabled || !legendFocusPreviewEnabled) return false;
  if (channels !== "all" && channels.size === 0) return false;
  return buildInteractiveLegendEntries(legends).some((entry) => {
    if (entry.legend.type !== "steps") return false;
    if (channels === "all") return true;
    const aesthetics = entry.legend.aesthetics ?? [entry.legend.scale];
    return aesthetics.some((aesthetic) => channels.has(aesthetic));
  });
}

/** Build a canonical `legend-focus` change event preferring `fullLabel ?? label`. */
export function legendFocusChangeEvent(input: {
  readonly state: "transient" | "committed";
  readonly source: InteractionSource;
  readonly identity: LegendEntryIdentity;
  readonly entry: Pick<SceneLegendEntry, "value" | "label" | "fullLabel">;
  readonly keys: readonly PropertyKey[];
}): LegendFocusChange {
  return {
    type: "legend-focus",
    phase: "change",
    state: input.state,
    source: input.source,
    scale: input.identity.scale,
    value: input.entry.value as CellValue,
    label: input.entry.fullLabel ?? input.entry.label,
    keys: input.keys,
  };
}

/**
 * Decide what a legend preview attempt should do with resolved keys.
 * Empty key sets clear any active preview instead of leaving stale emphasis.
 */
export function resolveLegendPreviewKeysDecision(
  keys: readonly PropertyKey[],
  entrySource: LegendInteractionSource,
):
  | { readonly type: "clear" }
  | {
      readonly type: "set";
      readonly keys: readonly PropertyKey[];
      readonly source: InteractionSource;
    } {
  return keys.length === 0
    ? { type: "clear" }
    : { type: "set", keys, source: legendInteractionSource(entrySource) };
}

/**
 * Emphasis keys shown while legend focus is enabled vs disabled.
 * Controller emphasis still flows through when local focus controls are off.
 */
export function resolveLegendEmphasisKeys(
  legendFocusEnabled: boolean,
  previewKeys: readonly PropertyKey[] | null,
  controllerKeys: readonly PropertyKey[] | null,
  localKeys: readonly PropertyKey[],
): readonly PropertyKey[] {
  if (!legendFocusEnabled) return controllerKeys ?? NO_EMPHASIS;
  return previewKeys ?? controllerKeys ?? localKeys;
}

export type LegendPreviewState = {
  readonly identity: LegendEntryIdentity;
  readonly keys: readonly PropertyKey[];
};

/**
 * Reconcile a transient preview against the current entry list / key index.
 * Clears when the identity disappears or its keys empty; refreshes when membership changes.
 */
export function reconcileLegendPreview(
  preview: LegendPreviewState | null,
  entries: readonly InteractiveLegendEntry[],
  keyIndex: LegendEntryKeyIndex,
): LegendPreviewState | null {
  if (preview === null) return null;
  const current = entries.find(({ identity }) =>
    sameLegendEntryIdentity(identity, preview.identity),
  );
  if (current === undefined) return null;
  const keys = keyIndex.keysFor(current.identity);
  if (keys.length === 0) return null;
  if (samePropertyKeySet(keys, preview.keys)) return preview;
  return { identity: current.identity, keys };
}

export type LegendCommittedState = {
  readonly identity: LegendEntryIdentity;
  readonly keys: readonly PropertyKey[];
};

export type LegendCommittedReconcilePlan =
  | { readonly type: "noop" }
  | { readonly type: "clear-committed" }
  | { readonly type: "clear-committed-local-emit" };

/** Pure plan for committed-legend reconciliation after data/domain reshuffle. */
export function planLegendCommittedReconcile(
  committed: LegendCommittedState | null,
  entries: readonly InteractiveLegendEntry[],
  keyIndex: LegendEntryKeyIndex,
  usesLocalEmphasis: boolean,
  localEmphasisCount: number,
): LegendCommittedReconcilePlan {
  if (committed === null) return { type: "noop" };
  const current = entries.find(({ identity }) =>
    sameLegendEntryIdentity(identity, committed.identity),
  );
  const currentKeys = current === undefined ? NO_KEYS : keyIndex.keysFor(current.identity);
  if (samePropertyKeySet(currentKeys, committed.keys)) return { type: "noop" };
  if (usesLocalEmphasis && localEmphasisCount > 0) {
    return { type: "clear-committed-local-emit" };
  }
  return { type: "clear-committed" };
}

const NO_KEYS: readonly PropertyKey[] = [];

export type LegendFocusDisabledClearPlan =
  | { readonly type: "noop" }
  | { readonly type: "clear-host" }
  | { readonly type: "clear-host-local" };

/** Pure plan when legend focus is turned off at runtime. */
export function planLegendFocusDisabledClear(
  legendFocusEnabled: boolean,
  hasPreview: boolean,
  hasCommitted: boolean,
  hasLocalEmphasis: boolean,
  usesLocalEmphasis: boolean,
): LegendFocusDisabledClearPlan {
  if (legendFocusEnabled || (!hasPreview && !hasCommitted && !hasLocalEmphasis)) {
    return { type: "noop" };
  }
  return usesLocalEmphasis ? { type: "clear-host-local" } : { type: "clear-host" };
}

export type LegendRovingFocusSyncPlan =
  | { readonly type: "noop"; readonly nextIndex: number }
  | { readonly type: "clamp-roving"; readonly nextIndex: number }
  | { readonly type: "refocus"; readonly nextIndex: number; readonly returnIndex: number };

/** Pure plan for legend roving-index clamping and DOM refocus after entry changes. */
export function planLegendRovingFocusSync(
  currentRoving: number,
  entryCount: number,
  focusedIndex: number | null,
): LegendRovingFocusSyncPlan {
  const nextIndex = clampLegendRovingIndex(currentRoving, entryCount);
  if (focusedIndex === null || entryCount === 0) {
    return nextIndex === currentRoving
      ? { type: "noop", nextIndex }
      : { type: "clamp-roving", nextIndex };
  }
  return {
    type: "refocus",
    nextIndex,
    returnIndex: clampLegendRovingIndex(focusedIndex, entryCount),
  };
}

// ---- DOM event routing ----

type LegendKeyAction =
  | { readonly type: "move"; readonly key: string }
  | { readonly type: "commit" }
  | { readonly type: "clear" }
  | { readonly type: "none" };

export type LegendKeyResolution = {
  readonly action: LegendKeyAction;
  readonly preventDefault: boolean;
};

const isRovingKey = (key: string): boolean =>
  key === "ArrowRight" ||
  key === "ArrowDown" ||
  key === "ArrowLeft" ||
  key === "ArrowUp" ||
  key === "Home" ||
  key === "End";

/** Pure decision for a legend target `keydown` handler. */
export function resolveLegendKeyAction(key: string): LegendKeyResolution {
  if (isRovingKey(key)) return { preventDefault: true, action: { type: "move", key } };
  if (key === "Enter" || key === " ") return { preventDefault: true, action: { type: "commit" } };
  if (key === "Escape") return { preventDefault: true, action: { type: "clear" } };
  return { preventDefault: false, action: { type: "none" } };
}

export type LegendPointerUpAction = { readonly type: "touch-commit" } | { readonly type: "none" };

/** Touch-commit only when pointerType is touch and touchIndex matches index. */
export function resolveLegendPointerUpAction(
  pointerType: string,
  index: number,
  touchIndex: number,
): LegendPointerUpAction {
  return pointerType === "touch" && touchIndex === index
    ? { type: "touch-commit" }
    : { type: "none" };
}

export type LegendClickAction =
  | { readonly type: "suppress" }
  | { readonly type: "commit"; readonly source: "keyboard" | "pointer" };

/** Priority: suppressClick (after touch commit) outranks detail-classified commit. */
export function resolveLegendClickAction(
  suppressClick: boolean,
  detail: number,
): LegendClickAction {
  if (suppressClick) return { type: "suppress" };
  return { type: "commit", source: detail === 0 ? "keyboard" : "pointer" };
}

/** Classify InteractionSource for the legend clear control click. */
export function resolveLegendClearControlSource(
  detail: number,
  pointerType: string | null,
): InteractionSource {
  if (detail === 0) return "keyboard";
  return pointerType === "touch" ? "touch" : "pointer";
}

/** Retain preview only when focus moves to another legend target inside this plot root. */
export function shouldClearLegendPreviewOnBlur(
  relatedTarget: EventTarget | null,
  root: ParentNode | null,
): boolean {
  if (!(relatedTarget instanceof Element) || !relatedTarget.matches("[data-gg-legend-target]"))
    return true;
  return root === null || !root.contains(relatedTarget);
}

/** Live region is required for surface tools, legend focus, or legend filtering. */
export function shouldRenderInteractionLiveRegion(
  surfaceInteractive: boolean,
  legendFocusEnabled: boolean,
  legendFilterEnabled = false,
): boolean {
  return surfaceInteractive || legendFocusEnabled || legendFilterEnabled;
}

export type LegendCommitAction =
  | { readonly type: "toggle-clear"; readonly source: InteractionSource }
  | { readonly type: "ignore" }
  | { readonly type: "commit"; readonly source: InteractionSource };

/**
 * Pure routing for legend commits.
 * Priority: toggle-clear when pressed matches → ignore when keys are empty → commit.
 */
export function resolveLegendCommitAction(
  pressed: LegendEntryIdentity | null,
  identity: LegendEntryIdentity,
  keyCount: number,
  entrySource: LegendInteractionSource,
): LegendCommitAction {
  const source = legendInteractionSource(entrySource);
  if (sameLegendEntryIdentity(pressed, identity)) return { type: "toggle-clear", source };
  if (keyCount === 0) return { type: "ignore" };
  return { type: "commit", source };
}

export type LegendPreviewDismissAction =
  | { readonly type: "none" }
  | { readonly type: "clear-only"; readonly source: InteractionSource }
  | { readonly type: "clear-and-emit"; readonly source: InteractionSource };

/**
 * Pure routing for preview leave: never emits clear when committed or
 * controller emphasis remains active.
 */
export function resolveLegendPreviewDismissAction(
  previewSource: LegendInteractionSource | null,
  committedEmphasisEmpty: boolean,
): LegendPreviewDismissAction {
  if (previewSource === null) return { type: "none" };
  const source = legendInteractionSource(previewSource);
  return committedEmphasisEmpty
    ? { type: "clear-and-emit", source }
    : { type: "clear-only", source };
}

/** Whether clearing all legend focus surfaces should emit a clear event. */
export function shouldEmitLegendFocusClear(
  hasPreview: boolean,
  hasCommitted: boolean,
  emphasisKeyCount: number,
): boolean {
  return hasPreview || hasCommitted || emphasisKeyCount > 0;
}
