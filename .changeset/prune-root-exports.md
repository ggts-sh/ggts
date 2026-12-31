---
"@ggts-sh/spec": minor
"@ggts-sh/core": minor
"@ggts-sh/compose": minor
"@ggts-sh/react": minor
"@ggts-sh/svelte": minor
"@ggts-sh/cli": minor
"@ggts-sh/skill": minor
---

Remove the exports that only ggts used from the root entries: TypeBox schemas,
reference tables, limit constants, palette arrays, single pipeline steps, and
helpers of the adapters. Components, builders, validators, `runPipeline()`,
`renderToSVGString()`, `registerAll()`, and the CLI are unchanged.

`@ggts-sh/react` now exports `COMPOSITION_DIAGNOSTIC_CATALOG` and the types of the
diagnostics that `ondiagnostic` receives.

Migration: <https://ggts.sh/guide/upgrading#root-entries-export-only-the-public-api>
