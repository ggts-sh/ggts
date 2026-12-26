---
"@ggts-sh/core": minor
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Add pure semantic presentation projection (`projectSemanticPresentation`, `resolvePresentationFocusKeys`, `resolveRectFocusPrimitives`, `projectSelectedAnchors`, `projectEmphasizedAnchors`, `projectInteractionMasks`, `needsIntervalConsumptionWalk`, and `EMPTY_INTERACTION_MASKS`) to `@ggts-sh/core/interaction`.

Unify `@ggts-sh/react` and `@ggts-sh/svelte` onto that projection seam:

- Both hosts draw selection rings for both `selectedKeys` and `intervalKeys` without muting unselected marks on selection (resolving #2208).
- Hovering any mark kind lifts it out of active legend mute via `mergePresentationFocusKeys` in both hosts.
- React passes keyless rect primitives into `buildPrimitiveInteractionMasks` so keyless rect `muteSiblings` matches Svelte.
- Treat emphasis arrays as immutable by contract and remove the four `Object.isFrozen` mutation-guard branches from Svelte's semantic projection wrapper.

Migration: none — additive.
