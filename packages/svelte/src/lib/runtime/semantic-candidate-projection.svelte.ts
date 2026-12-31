import type { BatchInteractionMask } from "@ggts-sh/core/internal";
import type { CandidateFacts, RenderModel } from "@ggts-sh/core";
import {
  EMPTY_INTERACTION_MASKS,
  collectSemanticMarks,
  needsIntervalConsumptionWalk,
  projectEmphasizedAnchors,
  projectInteractionMasks,
  projectSelectedAnchors,
  resolvePresentationFocusKeys,
  resolveRectFocusPrimitives,
  type IntervalConsumptionCandidate,
  type PlotInteractionInterval,
  type PresentationAnchor,
  type PresentationInspectionFocus,
  type SemanticMark,
} from "@ggts-sh/core/interaction";
import { untrack } from "svelte";

const NO_MARKS: readonly SemanticMark[] = [];
const NO_ANCHORS: readonly PresentationAnchor[] = [];
const NO_INTERVAL_CANDIDATES: readonly IntervalConsumptionCandidate<PropertyKey>[] = [];

export type SemanticCandidateProjectionDeps = {
  model: () => RenderModel | null;
  /** A new object when the marks or their keys change, not when only their places change. */
  marksEpoch: () => object | null;
  candidateSemanticKeys: (candidate: CandidateFacts) => readonly PropertyKey[];
  selectedKeys: () => readonly PropertyKey[];
  intervalKeys: () => readonly PropertyKey[];
  intervals: () => readonly PlotInteractionInterval<PropertyKey>[];
  /** Immutable by contract: callers must replace array references rather than mutating in place. */
  emphasisKeys: () => readonly PropertyKey[];
  /**
   * When true, rect inspection builds sibling-mute masks (#386 opt-in).
   * Default off — tooltip-only hover (#633).
   */
  muteSiblingsOnInspect?: () => boolean;
  inspectionFocus: () => PresentationInspectionFocus | null;
};

export type SemanticCandidateProjection = {
  readonly selectedAnchors: readonly PresentationAnchor[];
  readonly emphasizedAnchors: readonly PresentationAnchor[];
  readonly interactionMasks: readonly (BatchInteractionMask | null)[];
  readonly intervalConsumptionCandidates: readonly IntervalConsumptionCandidate<PropertyKey>[];
};

/**
 * Own the one semantic walk over CandidateStore and delegate presentation
 * projection to `@ggts-sh/core/interaction`. Emphasis arrays are immutable by
 * contract so membership checks and memoization never inspect `Object.isFrozen`.
 */
export function createSemanticCandidateProjection(
  deps: SemanticCandidateProjectionDeps,
): SemanticCandidateProjection {
  const muteSiblingsOnInspect = $derived(deps.muteSiblingsOnInspect?.() === true);
  const emphasisKeys = $derived(deps.emphasisKeys());
  const emphasisKeyCount = $derived(emphasisKeys.length);
  const emphasisKeySet = $derived(emphasisKeyCount > 0 ? new Set(emphasisKeys) : undefined);
  const focusActive = $derived(muteSiblingsOnInspect || emphasisKeyCount > 0);
  // Each part by itself: a move along a mark with the same keys gives a new focus with equal parts.
  const focusSourceKeys = $derived(focusActive ? deps.inspectionFocus()?.sourceKeys : undefined);
  const focusKey = $derived(focusActive ? (deps.inspectionFocus()?.key ?? null) : null);
  const focusKind = $derived(focusActive ? (deps.inspectionFocus()?.kind ?? null) : null);
  const presentationFocusKeys = $derived.by(() => {
    if (!focusActive || focusSourceKeys === undefined) return emphasisKeys;
    return resolvePresentationFocusKeys({
      emphasisKeys,
      ...(emphasisKeySet !== undefined && { emphasisKeySet }),
      inspectionFocus: { sourceKeys: focusSourceKeys, key: focusKey, kind: focusKind },
      muteSiblingsOnInspect,
    });
  });
  const selectedKeyCount = $derived(deps.selectedKeys().length);
  const presentationFocusKeyCount = $derived(presentationFocusKeys.length);
  const needIntervalWalk = $derived(needsIntervalConsumptionWalk(deps.intervals()));
  // Non-union interval keys consume this projection, so do not read them until
  // the non-union gate has been handled.
  const intervalKeyCount = $derived(deps.intervalKeys().length);

  // One boolean, so that a new key count does not walk the candidates again.
  const needsProjection = $derived(
    needIntervalWalk ||
      selectedKeyCount + intervalKeyCount + emphasisKeyCount + presentationFocusKeyCount > 0,
  );

  // All marks with their keys. One list serves all sizes between two epochs, and it stays
  // when the last key goes away.
  const allMarks = $derived.by((): readonly SemanticMark[] => {
    void deps.marksEpoch();
    return untrack(() => {
      const model = deps.model();
      return model === null
        ? NO_MARKS
        : collectSemanticMarks(model.candidates, deps.candidateSemanticKeys);
    });
  });
  const marks = $derived(needsProjection ? allMarks : NO_MARKS);

  const intervalConsumptionCandidates = $derived.by(
    (): readonly IntervalConsumptionCandidate<PropertyKey>[] =>
      needIntervalWalk ? marks : NO_INTERVAL_CANDIDATES,
  );
  // Selection: point and interval rings stay on even for large sets without muting.
  const selectedAnchors = $derived.by((): readonly PresentationAnchor[] => {
    const selectedKeys = deps.selectedKeys();
    const intervalKeys = deps.intervalKeys();
    if (selectedKeys.length === 0 && intervalKeys.length === 0) return NO_ANCHORS;
    const model = deps.model();
    return model === null
      ? NO_ANCHORS
      : projectSelectedAnchors(model.scene, marks, selectedKeys, intervalKeys);
  });
  // Legend/controller emphasis: density-gate rings so dense point series mute
  // without a dashed-ring field; paths/rects already use chrome "none".
  const emphasizedAnchors = $derived.by((): readonly PresentationAnchor[] => {
    if (emphasisKeyCount === 0) return NO_ANCHORS;
    const model = deps.model();
    return model === null ? NO_ANCHORS : projectEmphasizedAnchors(model.scene, marks, emphasisKeys);
  });
  const rectInspection = $derived.by(() => {
    if (!focusActive) return null;
    const primitives = resolveRectFocusPrimitives({
      emphasisKeyCount,
      muteSiblingsOnInspect,
      inspectionFocus: deps.inspectionFocus(),
    });
    // Project each rect inspection even when a producer reuses its address list.
    return primitives === null ? null : { primitives };
  });

  const interactionMasks = $derived.by((): readonly (BatchInteractionMask | null)[] => {
    // A mask holds no places, so it stays for all sizes between two epochs.
    void deps.marksEpoch();
    const model = untrack(deps.model);
    if (model === null) return EMPTY_INTERACTION_MASKS;
    return projectInteractionMasks(
      model.scene.batches,
      marks,
      presentationFocusKeys,
      rectInspection?.primitives ?? null,
      emphasisKeySet === undefined ? undefined : { keys: emphasisKeys, set: emphasisKeySet },
    );
  });

  return {
    get selectedAnchors() {
      return selectedAnchors;
    },
    get emphasizedAnchors() {
      return emphasizedAnchors;
    },
    get interactionMasks() {
      return interactionMasks;
    },
    get intervalConsumptionCandidates() {
      return intervalConsumptionCandidates;
    },
  };
}
