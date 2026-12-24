import {
  buildInteractionMasks,
  buildPrimitiveInteractionMasks,
  type BatchInteractionMask,
  type CandidateFacts,
  type RenderModel,
} from "@ggts-sh/core";
import { anchorsOfMarks, collectSemanticMarks, type SemanticMark } from "@ggts-sh/core/interaction";
import { untrack } from "svelte";

import type { PlotInteractionInterval } from "../interaction/interaction.js";
import type { IntervalConsumptionCandidate } from "../interval/consumption.js";
import {
  applyEmphasisRingDensityGate,
  mergePresentationFocusKeys,
  type PresentationAnchor,
  type PresentationInspectionFocus,
} from "../selection/selection.js";

const NO_MARKS: readonly SemanticMark[] = [];
const NO_ANCHORS: PresentationAnchor[] = [];
/** Stable empty masks — avoid fresh `[]` identity churn on tooltip-only hover. */
const EMPTY_INTERACTION_MASKS = Object.freeze([]) as readonly (BatchInteractionMask | null)[];

export type SemanticCandidateProjectionDeps = {
  model: () => RenderModel | null;
  /** A new object when the marks or their keys change, not when only their places change. */
  marksEpoch: () => object | null;
  candidateSemanticKeys: (candidate: CandidateFacts) => readonly PropertyKey[];
  selectedKeys: () => readonly PropertyKey[];
  intervalKeys: () => readonly PropertyKey[];
  intervals: () => readonly PlotInteractionInterval<PropertyKey>[];
  emphasisKeys: () => readonly PropertyKey[];
  /**
   * When true, rect inspection builds sibling-mute masks (#386 opt-in).
   * Default off — tooltip-only hover (#633).
   */
  muteSiblingsOnInspect?: () => boolean;
  inspectionFocus: () => PresentationInspectionFocus | null;
};

export type SemanticCandidateProjection = {
  readonly selectedAnchors: PresentationAnchor[];
  readonly emphasizedAnchors: PresentationAnchor[];
  readonly interactionMasks: readonly (BatchInteractionMask | null)[];
  readonly intervalConsumptionCandidates: readonly IntervalConsumptionCandidate<PropertyKey>[];
};

/**
 * Own the one semantic walk over CandidateStore and all presentation shapes
 * derived from it. A gate on "any key" lets key changes reuse the projection.
 */
export function createSemanticCandidateProjection(
  deps: SemanticCandidateProjectionDeps,
): SemanticCandidateProjection {
  const muteSiblingsOnInspect = $derived(deps.muteSiblingsOnInspect?.() === true);
  const emphasisKeySet = $derived.by((): ReadonlySet<PropertyKey> | null => {
    const keys = deps.emphasisKeys();
    // Frozen keys keep the membership index valid for the current emphasis.
    return Object.isFrozen(keys) ? new Set(keys) : null;
  });
  // Each part by itself: a move along a mark with the same keys gives a new focus with equal parts.
  const focusSourceKeys = $derived(deps.inspectionFocus()?.sourceKeys);
  const focusKey = $derived(deps.inspectionFocus()?.key ?? null);
  const focusKind = $derived(deps.inspectionFocus()?.kind ?? null);
  const presentationFocusKeys = $derived.by(() => {
    const emphasis = deps.emphasisKeys();
    // Without this read, a hover does not mark every SVG mark as maybe changed.
    if (!muteSiblingsOnInspect && emphasis.length === 0 && Object.isFrozen(emphasis)) {
      return emphasis;
    }
    // Mutable emphasis can change in place between inspections.
    if (!Object.isFrozen(emphasis)) void deps.inspectionFocus();
    if (focusSourceKeys === undefined) return emphasis;
    const keys = emphasisKeySet;
    if (
      keys !== null &&
      emphasis.length > 0 &&
      (focusKey === null || keys.has(focusKey)) &&
      focusSourceKeys.every((key) => keys.has(key))
    ) {
      return emphasis;
    }
    const focus = { sourceKeys: focusSourceKeys, key: focusKey, kind: focusKind };
    return mergePresentationFocusKeys(emphasis, focus, { muteSiblings: muteSiblingsOnInspect });
  });
  const selectedKeyCount = $derived(deps.selectedKeys().length);
  const emphasisKeyCount = $derived(deps.emphasisKeys().length);
  const presentationFocusKeyCount = $derived(presentationFocusKeys.length);
  const needIntervalConsumptionWalk = $derived(
    deps.intervals().length > 0 && deps.intervals()[0]?.preset !== "union",
  );
  // Non-union interval keys consume this projection, so do not read them until
  // the non-union gate has been handled.
  const intervalKeyCount = $derived(deps.intervalKeys().length);

  // One boolean, so that a new key count does not walk the candidates again.
  const needsProjection = $derived(
    needIntervalConsumptionWalk ||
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
      needIntervalConsumptionWalk ? marks : [],
  );
  const anchorsOf = (keys: readonly PropertyKey[]): PresentationAnchor[] => {
    const model = keys.length === 0 ? null : deps.model();
    return model === null ? NO_ANCHORS : anchorsOfMarks(model.scene, marks, keys);
  };
  // Selection: point rings stay on even for large sets (D2).
  const selectedAnchors = $derived(
    anchorsOf([...new Set([...deps.selectedKeys(), ...deps.intervalKeys()])]),
  );
  // Legend/controller emphasis: density-gate rings so dense point series mute
  // without a dashed-ring field; paths/rects already use chrome "none".
  const emphasizedAnchors = $derived(applyEmphasisRingDensityGate(anchorsOf(deps.emphasisKeys())));
  const rectInspection = $derived.by(() => {
    if (!muteSiblingsOnInspect && emphasisKeyCount === 0) return null;
    const focus = deps.inspectionFocus();
    const primitives = focus?.kind === "rects" ? focus.primitives : undefined;
    if (primitives === undefined || primitives.length === 0) return null;
    // Project each rect inspection even when a producer reuses its address list.
    return { primitives };
  });

  const interactionMasks = $derived.by((): readonly (BatchInteractionMask | null)[] => {
    // A mask holds no places, so it stays for all sizes between two epochs.
    void deps.marksEpoch();
    const model = untrack(deps.model);
    if (model === null) return EMPTY_INTERACTION_MASKS;
    // Mutable emphasis can change in place between inspections.
    if (!Object.isFrozen(deps.emphasisKeys())) void deps.inspectionFocus();
    const rectPrimitives = rectInspection?.primitives ?? null;
    if (presentationFocusKeys.length > 0) {
      return buildInteractionMasks(
        model.scene.batches,
        presentationFocusKeys,
        marks,
        rectPrimitives ?? undefined,
      );
    }
    return rectPrimitives === null
      ? EMPTY_INTERACTION_MASKS
      : buildPrimitiveInteractionMasks(model.scene.batches, rectPrimitives);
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
