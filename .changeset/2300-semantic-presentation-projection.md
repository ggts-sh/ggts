---
"@ggts-sh/core": minor
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Add pure semantic presentation projection (`projectSemanticPresentation`, `resolvePresentationFocusKeys`, `resolveRectFocusPrimitives`, `projectSelectedAnchors`, `projectEmphasizedAnchors`, `projectInteractionMasks`, `needsIntervalConsumptionWalk`, `EMPTY_INTERACTION_MASKS`, `SemanticPresentation`, and `SemanticPresentationInput`) to `@ggts-sh/core/interaction`, plus optional `MergePresentationFocusOptions.emphasisKeySet` for prebuilt membership checks.

Unify `@ggts-sh/react` and `@ggts-sh/svelte` onto that projection seam:

- Both hosts draw selection rings for both `selectedKeys` and `intervalKeys` without muting unselected marks on selection (resolving #2208).
- Hovering any mark kind lifts it out of active legend mute via `mergePresentationFocusKeys` in both hosts.
- React passes keyless rect primitives into interaction mask building (`buildPrimitiveInteractionMasks` when focus keys are empty, `buildInteractionMasksWithLookup` when emphasis is active) so keyless rect `muteSiblings` matches Svelte.
- Treat emphasis arrays as immutable by contract and remove the four `Object.isFrozen` mutation-guard branches from Svelte's internal semantic projection wrapper (callers must replace array references rather than mutating in place).

Migration: none — additive `@ggts-sh/core/interaction` exports; host alignment changes selection muting, hover un-muting, and keyless rect `muteSiblings` to match the canonical contract recorded in ADR 0025.
