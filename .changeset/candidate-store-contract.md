---
"@ggts-sh/core": minor
"@ggts-sh/svelte": patch
"@ggts-sh/react": patch
---

Require `lineagesOf` on `CandidateStore` and `RELEASED_CANDIDATE_STORE` (and `queryLineages` on `SemanticViewportPanel`), unify pre-build and post-build `CandidateStore.dispose()` state (`epoch: -1`, `size: 0`, empty `lineagesOf`), replace the `maxDistance: -Infinity` sentinel with `unboundedAutoX?: boolean` across normalization, core nearest lookup, Svelte, and React, and remove `StaticQuadtree` from `@ggts-sh/core/dom` exports.

Migration: <https://ggts.sh/guide/upgrading#candidatestore-contract-and-staticquadtree-move>
