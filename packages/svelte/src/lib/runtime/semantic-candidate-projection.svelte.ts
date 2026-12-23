import {
  buildInteractionMasks,
  buildPrimitiveInteractionMasks,
  type BatchInteractionMask,
  type CandidateFacts,
  type RenderModel,
} from "@ggts-sh/core";

import type { PlotInteractionInterval } from "../interaction/interaction.js";
import type { IntervalConsumptionCandidate } from "../interval/consumption.js";
import {
  anchorsFromCandidateKeys,
  applyEmphasisRingDensityGate,
  collectCandidates,
  mergePresentationFocusKeys,
  type PresentationAnchor,
  type PresentationInspectionFocus,
} from "../selection/selection.js";

type SemanticCandidate = IntervalConsumptionCandidate<PropertyKey> & {
  readonly x: number;
  readonly y: number;
  readonly batchIndex: number;
  readonly primitiveIndex: number;
  readonly kind: string;
};

/** Stable empty masks — avoid fresh `[]` identity churn on tooltip-only hover. */
const EMPTY_INTERACTION_MASKS = Object.freeze([]) as readonly (BatchInteractionMask | null)[];

export type SemanticCandidateProjectionDeps = {
  model: () => RenderModel | null;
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
  const presentationFocusKeys = $derived.by(() => {
    const emphasis = deps.emphasisKeys();
    // Without this read, a hover does not mark every SVG mark as maybe changed.
    if (!muteSiblingsOnInspect && emphasis.length === 0 && Object.isFrozen(emphasis)) {
      return emphasis;
    }
    const focus = deps.inspectionFocus();
    if (focus !== null && emphasis.length > 0) {
      const keys = emphasisKeySet;
      if (
        keys !== null &&
        (focus.key === null || keys.has(focus.key)) &&
        focus.sourceKeys.every((key) => keys.has(key))
      ) {
        return emphasis;
      }
    }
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

  const sharedCandidateProjection = $derived.by((): SemanticCandidate[] => {
    if (!needsProjection) return [];
    const model = deps.model();
    if (model === null) return [];
    return collectCandidates(model.candidates, (candidate) => {
      const batch = model.scene.batches[candidate.batchIndex];
      const width =
        batch?.kind === "glyphs" ? batch.boxWidths?.[candidate.primitiveIndex] : undefined;
      const height =
        batch?.kind === "glyphs" ? batch.boxHeights?.[candidate.primitiveIndex] : undefined;
      const textAnchor = batch?.kind === "glyphs" ? batch.anchor : undefined;
      return {
        x: candidate.x,
        y: candidate.y,
        kind: candidate.kind,
        batchIndex: candidate.batchIndex,
        primitiveIndex: candidate.primitiveIndex,
        panelId: candidate.panelId,
        keys: deps.candidateSemanticKeys(candidate),
        ...(candidate.xValue !== undefined && { xValue: candidate.xValue }),
        ...(candidate.yValue !== undefined && { yValue: candidate.yValue }),
        ...(width !== undefined &&
          height !== undefined && {
            width,
            height,
            ...(textAnchor !== undefined && { textAnchor }),
          }),
      };
    });
  });

  const intervalConsumptionCandidates = $derived.by(
    (): readonly IntervalConsumptionCandidate<PropertyKey>[] =>
      needIntervalConsumptionWalk ? sharedCandidateProjection : [],
  );
  // Selection: point rings stay on even for large sets (D2).
  const selectedAnchors = $derived(
    anchorsFromCandidateKeys(sharedCandidateProjection, [
      ...new Set([...deps.selectedKeys(), ...deps.intervalKeys()]),
    ]),
  );
  // Legend/controller emphasis: density-gate rings so dense point series mute
  // without a dashed-ring field; paths/rects already use chrome "none".
  const emphasizedAnchors = $derived(
    applyEmphasisRingDensityGate(
      anchorsFromCandidateKeys(sharedCandidateProjection, deps.emphasisKeys()),
    ),
  );
  const rectInspection = $derived.by(() => {
    if (!muteSiblingsOnInspect && emphasisKeyCount === 0) return null;
    const focus = deps.inspectionFocus();
    const primitives = focus?.kind === "rects" ? focus.primitives : undefined;
    if (primitives === undefined || primitives.length === 0) return null;
    // Project each rect inspection even when a producer reuses its address list.
    return { primitives };
  });

  const interactionMasks = $derived.by((): readonly (BatchInteractionMask | null)[] => {
    const model = deps.model();
    if (model === null) return EMPTY_INTERACTION_MASKS;
    // Mutable emphasis can change in place between inspections.
    if (!Object.isFrozen(deps.emphasisKeys())) void deps.inspectionFocus();
    const rectPrimitives = rectInspection?.primitives ?? null;
    if (presentationFocusKeys.length > 0) {
      return buildInteractionMasks(
        model.scene.batches,
        presentationFocusKeys,
        sharedCandidateProjection,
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
