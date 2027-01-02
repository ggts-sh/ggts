/** Shared copy contract patterns enforced across root and package READMEs. */
export const CANONICAL_SENTENCE =
  "ggts is a fast agent-native implementation of the grammar of graphics in TypeScript, inspired by ggplot2.";

export const BANNED_ADVERBS =
  /\b(very|really|just|simply|actually|extremely|incredibly|truly|quite|mechanically|explicitly|locally|structurally)\b/i;

export const PRE_1_0 = /pre-1\.0/i;
export const GGSVELTE = /ggsvelte/i;
export const POSSESSIVE_GGPLOT2 = /ggplot2['’]s/i;
export const STALE_DOCS_ROUTES = /ggts\.sh\/(?:roadmap|guide\/lifecycle|guide\/advisories)/;
