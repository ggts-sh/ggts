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

- Public root and subpath exports follow Semantic Versioning ([ADR-0027](https://github.com/ggts-sh/ggts/blob/main/docs/decisions/0027-semantic-versioning.md)); JSDoc marks exceptions `@experimental` or `@deprecated`. Cross-package helpers live in `@ggts-sh/{spec,core,compose}/internal` outside SemVer, keeping root entries to public API ([ADR-0028](https://github.com/ggts-sh/ggts/blob/main/docs/decisions/0028-internal-entries.md)).
- Lock `PortableSpec` JSON Schema `v1` (`https://ggts.sh/schema/v1.json`, with `v0.json` as an alias). Ship `validate()` and `lintSpec()` structured diagnostics, DOM-free headless SVG rendering, hybrid SVG/canvas rendering, and the `ggts check` and `ggts render` CLI loop.
- Align React and Svelte 5 `Coord*` exports (including `CoordCartesian`, `CoordEqual`, and `CoordTransform`), order dodged bars, columns, boxplots, and violins by trained discrete color or fill scale domain across categories, and stop installing the temporal runtime on barrel import: date scale components call `installTemporal()` on render so unbundled SSR and bundled builds produce identical axes. Charts without a date scale component that parse non-ISO dates or format date ticks must call `installTemporal()`.

Migration: <https://ggts.sh/guide/changelog>
