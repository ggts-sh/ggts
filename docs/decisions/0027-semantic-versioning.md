# 0027 — Semantic versioning replaces lifecycle tags

- **Status:** accepted
- **Date:** 2026-12-31
- **Supersedes:** the lifecycle tags of decision 0012, and "Versioning and
  support windows" of decision 0013.
- **Artifacts:** `CONTRIBUTING.md` "Stability policy",
  `scripts/deprecation-wiring.test.ts`,
  `/reference/schema#editions`.

## Context

Each export of a package entry point had a lifecycle tag. A script collected the
tags into `lifecycle.json`, and a docs page listed them. An export without a tag
of its own got the default of its file, `experimental`.

At 0.64 the file listed 3,206 exports: 2,956 `experimental` (92%), 250
`stable-intent`, and none `stable`. `gg()`, `lintSpec()`, and `registerAll()`
were `experimental`. `validate()` was `stable-intent` in `@ggts-sh/spec` and
`experimental` in `@ggts-sh/react`. The tags did not show which exports were
likely to change.

## Decision

- From 1.0.0 the packages follow Semantic Versioning. An export of an entry
  point in the `exports` map of a package is public and stable. A change that
  breaks it needs a major release. The `internal` entries of decision 0028 are the
  exception.
- Two JSDoc tags mark an exception on the declaration: `@experimental` for an
  export that can change in a minor release, and `@deprecated` for an export
  that a major release can remove.
- Before 1.0.0, a change that breaks an export needs a minor release and a
  migration note. No export has a deprecation window, because the windows of
  decision 0013 depended on the lifecycle tags.
- The migration material of decision 0013 stays: the `Migration:` marker, the
  before/after section, the type-checked fixture, the runtime diagnostic, and the
  codemod bar. From 1.0.0, the before/after section is a diff in the Changelog
  (`/guide/changelog`). `/guide/upgrading` is the archive of the notes for 0.x.
- Defaults editions (decision 0012) stay. They version the default look of a
  spec, not the API.

## Consequences

- From 1.0.0, a new export is stable in the release that adds it. A helper that
  only another ggts package needs does not belong in a root entry point.
- A reader finds the stability of an export in the editor, on the export.
- `/guide/lifecycle` redirects to `/guide/production`. Published versions of the
  skill link to the old page.
- The docs search read the names of the exports from `lifecycle.json`. It now
  reads them from the reference tables and from `API_SEARCH_TARGETS` in
  `scripts/gen-docs-search.ts`.
