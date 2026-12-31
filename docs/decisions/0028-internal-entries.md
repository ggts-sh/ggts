# 0028 — Shared helpers live in `internal` entries

- **Status:** accepted
- **Date:** 2026-12-31
- **Amends:** decision 0027, which makes every export of an entry point public.
- **Artifacts:** `packages/{spec,core,compose}/src/internal-entry.ts`,
  `scripts/root-exports.test.ts`, `CONTRIBUTING.md` "Stability policy".

## Context

At 0.64 the root entries of `@ggts-sh/spec`, `@ggts-sh/core`, and
`@ggts-sh/compose` exported 1,456 names. No guide, README, skill page, or example
imports 493 of them: reference tables of the docs site, limit constants, TypeBox
schemas, and helpers that the adapters call. From 1.0.0, a change to any of them
would need a major release.

The adapters need some of these helpers. They cannot import the module by path,
because the `exports` map of a package blocks it.

## Decision

- A helper that another ggts package calls goes in the `internal` entry of its
  package, for example `@ggts-sh/core/internal`. npm publishes the entry, but it
  is not public API and Semantic Versioning does not cover it.
- Within one major version, a change to an `internal` entry only adds names. The
  packages depend on each other through caret ranges, so npm can install an older
  `@ggts-sh/svelte` with a newer `@ggts-sh/core`.
- A table or constant that only the docs site, a script, or a test reads has no
  export. The reader imports the module by path.
- A root entry shares no name with the `internal` entry of its package.

## Alternatives

- An `@internal` JSDoc tag on the root export. Editors still offer the name, and
  a user finds out at the next release that it was not public.
- A copy of the helpers in each adapter. A copy of a module has its own state,
  so a geom that the app registers would be missing in the copy.
- Exact versions between the packages. An `internal` entry could then drop names,
  but an app that updates only one package would install two copies of core.

## Consequences

- The three root entries lose 493 names, and the adapters lose the ones that they
  re-export. The upgrade guide names the replacements.
- To remove a name from an `internal` entry, wait for a major version.
- `scripts/root-exports.test.ts` fails when a root entry exports a reference
  table, a limit constant, or a TypeBox schema.
