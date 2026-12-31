# 0027 — Semantic versioning replaces lifecycle tags

- **Status:** accepted
- **Date:** 2026-12-31
- **Supersedes:** the lifecycle tags of decision 0012, and "Versioning and
  support windows" of decision 0013 for 1.x releases.
- **Artifacts:** `CONTRIBUTING.md` "Stability policy",
  `scripts/deprecation-wiring.test.ts`,
  `/guide/production#defaults-editions`.

## Context

Each export of a package entry point had a lifecycle tag. A script collected the
tags into `lifecycle.json`, and a docs page listed them. An export without a tag
of its own got the default of its file, `experimental`.

At 0.64 the file listed 3,206 exports: 2,956 `experimental`, 250
`stable-intent`, and none `stable`. `gg()`, `lintSpec()`, `registerAll()`, and
`GGPlotStatic` were `experimental`, because no person had changed the default. A
reader who assessed the packages for adoption saw that 92% of the API could
change in any release, and could not tell which part of that 92% was at risk.

## Decision

- From 1.0.0 the packages follow Semantic Versioning. An export of an entry
  point in the `exports` map of a package is public and stable. A change that
  breaks it needs a major release.
- Two JSDoc tags mark an exception on the declaration: `@experimental` for an
  export that can change in a minor release, and `@deprecated` for an export
  that a major release can remove.
- The deprecation windows of decision 0013 end with 0.x. In 1.x, a deprecated
  export works until the next major release.
- The migration material of decision 0013 stays: the `Migration:` marker, the
  before/after section, the type-checked fixture, the runtime diagnostic, and the
  codemod bar.
- Defaults editions (decision 0012) stay. They version the default look of a
  spec, not the API.
- Until 1.0.0 ships, a breaking change rides a minor release with a migration
  note.

## Consequences

- An export is a commitment when it merges. A helper that only another ggts
  package needs does not belong in a root entry point.
- A reader finds the stability of an export in the editor, on the export.
- `/guide/lifecycle` redirects to `/guide/production`, because published
  versions of the skill and the packages link to it.
- The docs search held one entry per export, and each one opened the list of
  exports. It now holds the grammar components, their helpers, and the entry
  points, and each one opens the page that documents it.
