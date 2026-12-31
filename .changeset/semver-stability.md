---
"@ggts-sh/spec": patch
"@ggts-sh/core": patch
"@ggts-sh/compose": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
"@ggts-sh/cli": patch
"@ggts-sh/skill": patch
---

Remove the `@lifecycle` comments from the package entry points. The packages
follow Semantic Versioning, and `@experimental` or `@deprecated` marks an
exception on the export itself. The skill links to the defaults-editions section
of the production guide.

Migration: none — internal comments and skill text; no export changes.
