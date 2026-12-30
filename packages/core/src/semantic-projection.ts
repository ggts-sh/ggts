/**
 * Pure semantic presentation projection shared by React and Svelte hosts.
 *
 * Keeps selection rings, density-gated emphasis rings, hover-during-legend-mute
 * focus merging, keyless rect sibling-mute masks, and interval-consumption
 * candidates behind one pipeline-free seam.
 *
 * Emphasis arrays passed to this module are immutable by contract; callers
 * must replace array references rather than mutating them in place.
 */
import {
  applyEmphasisRingDensityGate,
  mergePresentationFocusKeys,
  type PresentationAnchor,
  type PresentationInspectionFocus,
} from "./host-selection.js";
import {
  buildInteractionMasks,
  buildInteractionMasksWithLookup,
  buildPrimitiveInteractionMasks,
  type BatchInteractionMask,
  type FocusedPrimitive,
  type FocusKeyLookup,
} from "./interaction-mask.js";
import type { PlotInteractionInterval } from "./interaction-types.js";
import type { IntervalConsumptionCandidate } from "./interval-consumption.js";
import type { GeometryBatch, Scene } from "./scene.js";
import { anchorsOfMarks, type SemanticMark } from "./semantic-marks.js";

const NO_ANCHORS: readonly PresentationAnchor[] = Object.freeze([]);
const NO_INTERVAL_CANDIDATES: readonly IntervalConsumptionCandidate<PropertyKey>[] =
  /* @__PURE__ */ Object.freeze([]);
/** Stable empty masks — avoid fresh `[]` identity churn on tooltip-only hover. */
export const EMPTY_INTERACTION_MASKS: readonly (BatchInteractionMask | null)[] = Object.freeze([]);

export type SemanticPresentationInput = {
  readonly scene: Pick<Scene, "batches" | "panels"> | null;
  readonly marks: readonly SemanticMark[];
  readonly selectedKeys: readonly PropertyKey[];
  readonly intervalKeys: readonly PropertyKey[];
  readonly intervals: readonly PlotInteractionInterval<PropertyKey>[];
  readonly emphasisKeys: readonly PropertyKey[];
  readonly emphasisKeySet?: ReadonlySet<PropertyKey>;
  readonly muteSiblingsOnInspect?: boolean;
  readonly inspectionFocus: PresentationInspectionFocus | null;
};

export type SemanticPresentation = {
  readonly selectedAnchors: readonly PresentationAnchor[];
  readonly emphasizedAnchors: readonly PresentationAnchor[];
  readonly presentationFocusKeys: readonly PropertyKey[];
  readonly interactionMasks: readonly (BatchInteractionMask | null)[];
  readonly intervalConsumptionCandidates: readonly IntervalConsumptionCandidate<PropertyKey>[];
};

/** Non-union intervals need semantic candidate walks for cross-panel/independent consumption. */
export function needsIntervalConsumptionWalk(
  intervals: readonly PlotInteractionInterval<PropertyKey>[],
): boolean {
  return intervals.length > 0 && intervals[0]?.preset !== "union";
}

/**
 * Compute mask focus keys from immutable emphasis keys and live inspection focus.
 * Hovering any mark kind lifts it out of active legend mute. When emphasis is
 * already non-empty and contains every focus key, returns `emphasisKeys` unchanged.
 */
export function resolvePresentationFocusKeys(input: {
  readonly emphasisKeys: readonly PropertyKey[];
  readonly emphasisKeySet?: ReadonlySet<PropertyKey>;
  readonly inspectionFocus: PresentationInspectionFocus | null;
  readonly muteSiblingsOnInspect?: boolean;
}): readonly PropertyKey[] {
  const muteSiblings = input.muteSiblingsOnInspect === true;
  const { emphasisKeys, inspectionFocus } = input;
  if ((!muteSiblings && emphasisKeys.length === 0) || inspectionFocus === null) {
    return emphasisKeys;
  }
  return mergePresentationFocusKeys(emphasisKeys, inspectionFocus, {
    muteSiblings,
    ...(input.emphasisKeySet !== undefined && { emphasisKeySet: input.emphasisKeySet }),
  });
}

/** Keyless rect primitives that participate in interaction masks when rect mute or emphasis is active. */
export function resolveRectFocusPrimitives(input: {
  readonly emphasisKeyCount: number;
  readonly muteSiblingsOnInspect?: boolean;
  readonly inspectionFocus: PresentationInspectionFocus | null;
}): readonly FocusedPrimitive[] | null {
  if (input.muteSiblingsOnInspect !== true && input.emphasisKeyCount === 0) return null;
  const primitives =
    input.inspectionFocus?.kind === "rects" ? input.inspectionFocus.primitives : undefined;
  return primitives === undefined || primitives.length === 0 ? null : primitives;
}

/** Selection and interval anchors (ungated — persistent selections keep rings at any density). */
export function projectSelectedAnchors(
  scene: Pick<Scene, "batches" | "panels">,
  marks: readonly SemanticMark[],
  selectedKeys: readonly PropertyKey[],
  intervalKeys: readonly PropertyKey[],
): readonly PresentationAnchor[] {
  if (selectedKeys.length === 0 && intervalKeys.length === 0) return NO_ANCHORS;
  const keys =
    intervalKeys.length === 0
      ? selectedKeys
      : selectedKeys.length === 0
        ? intervalKeys
        : [...new Set([...selectedKeys, ...intervalKeys])];
  return anchorsOfMarks(scene, marks, keys);
}

/** Legend/controller emphasis anchors (density-gated so dense series mute without rings). */
export function projectEmphasizedAnchors(
  scene: Pick<Scene, "batches" | "panels">,
  marks: readonly SemanticMark[],
  emphasisKeys: readonly PropertyKey[],
): readonly PresentationAnchor[] {
  return emphasisKeys.length === 0
    ? NO_ANCHORS
    : applyEmphasisRingDensityGate(anchorsOfMarks(scene, marks, emphasisKeys));
}

function focusLookupForBase(
  presentationFocusKeys: readonly PropertyKey[],
  baseEmphasis: { readonly keys: readonly PropertyKey[]; readonly set: ReadonlySet<PropertyKey> },
): FocusKeyLookup | null {
  if (presentationFocusKeys === baseEmphasis.keys) return baseEmphasis.set;
  const baseKeys = baseEmphasis.keys;
  if (
    baseKeys.length !== baseEmphasis.set.size ||
    presentationFocusKeys.length <= baseKeys.length ||
    !baseKeys.every((key, index) => Object.is(presentationFocusKeys[index], key))
  ) {
    return null;
  }
  const extra = presentationFocusKeys.slice(baseKeys.length);
  const extraSet = extra.length > 4 ? new Set(extra) : null;
  return {
    size: baseEmphasis.set.size + extra.length,
    has: (key) =>
      baseEmphasis.set.has(key) || (extraSet === null ? extra.includes(key) : extraSet.has(key)),
  };
}

/** Per-batch interaction masks from presentation focus keys and optional keyless rect primitives. */
export function projectInteractionMasks(
  batches: readonly GeometryBatch[],
  marks: readonly SemanticMark[],
  presentationFocusKeys: readonly PropertyKey[],
  rectPrimitives: readonly FocusedPrimitive[] | null,
  baseEmphasis?: { readonly keys: readonly PropertyKey[]; readonly set: ReadonlySet<PropertyKey> },
): readonly (BatchInteractionMask | null)[] {
  if (presentationFocusKeys.length > 0) {
    const lookup =
      baseEmphasis === undefined ? null : focusLookupForBase(presentationFocusKeys, baseEmphasis);
    return lookup === null
      ? buildInteractionMasks(batches, presentationFocusKeys, marks, rectPrimitives ?? undefined)
      : buildInteractionMasksWithLookup(batches, lookup, marks, rectPrimitives ?? undefined);
  }
  return rectPrimitives === null || rectPrimitives.length === 0
    ? EMPTY_INTERACTION_MASKS
    : buildPrimitiveInteractionMasks(batches, rectPrimitives);
}

/** Project active interaction state onto anchors, focus keys, masks, and interval candidates. */
export function projectSemanticPresentation(
  input: SemanticPresentationInput,
): SemanticPresentation {
  const muteSiblingsOnInspect = input.muteSiblingsOnInspect === true;
  const presentationFocusKeys = resolvePresentationFocusKeys({
    emphasisKeys: input.emphasisKeys,
    ...(input.emphasisKeySet !== undefined && { emphasisKeySet: input.emphasisKeySet }),
    inspectionFocus: input.inspectionFocus,
    muteSiblingsOnInspect,
  });
  const rectPrimitives = resolveRectFocusPrimitives({
    emphasisKeyCount: input.emphasisKeys.length,
    muteSiblingsOnInspect,
    inspectionFocus: input.inspectionFocus,
  });
  const intervalConsumptionCandidates = needsIntervalConsumptionWalk(input.intervals)
    ? input.marks
    : NO_INTERVAL_CANDIDATES;
  if (input.scene === null) {
    return {
      selectedAnchors: NO_ANCHORS,
      emphasizedAnchors: NO_ANCHORS,
      presentationFocusKeys,
      interactionMasks: EMPTY_INTERACTION_MASKS,
      intervalConsumptionCandidates,
    };
  }
  const baseEmphasis =
    input.emphasisKeySet === undefined
      ? undefined
      : { keys: input.emphasisKeys, set: input.emphasisKeySet };
  return {
    selectedAnchors: projectSelectedAnchors(
      input.scene,
      input.marks,
      input.selectedKeys,
      input.intervalKeys,
    ),
    emphasizedAnchors: projectEmphasizedAnchors(input.scene, input.marks, input.emphasisKeys),
    presentationFocusKeys,
    interactionMasks: projectInteractionMasks(
      input.scene.batches,
      input.marks,
      presentationFocusKeys,
      rectPrimitives,
      baseEmphasis,
    ),
    intervalConsumptionCandidates,
  };
}
