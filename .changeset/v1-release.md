---
"@ggts-sh/spec": major
"@ggts-sh/core": major
"@ggts-sh/compose": major
"@ggts-sh/svelte": major
"@ggts-sh/react": major
"@ggts-sh/cli": major
"@ggts-sh/skill": major
---

Release ggts `1.0.0` across `@ggts-sh/spec`, `@ggts-sh/core`, `@ggts-sh/compose`, `@ggts-sh/svelte`, `@ggts-sh/react`, `@ggts-sh/cli`, and `@ggts-sh/skill`.

- Public root and subpath exports follow Semantic Versioning (ADR-0027), with `@experimental` and `@deprecated` marked in JSDoc. Cross-package helpers live in `@ggts-sh/{spec,core,compose}/internal` outside SemVer, keeping root entries public (ADR-0028).
- Lock the `PortableSpec` JSON Schema at `v1` (`https://ggts.sh/schema/v1.json`, with `v0.json` as an alias), `validate()` and `lintSpec()` structured diagnostics, DOM-free headless SVG rendering, hybrid SVG/canvas rendering, and the `ggts check` and `ggts render` CLI loop.
- Match React and Svelte 5 component APIs (including `CoordCartesian`, `CoordEqual`, and `CoordTransform`), order dodged groups by trained scale domain across categories, and call `installTemporal()` when date scale components render so unbundled SSR and bundled builds produce identical axes.

Migration: <https://ggts.sh/guide/changelog>
