// ggts — Svelte 5 adapter (`@ggts-sh/svelte`). Registers the basic grammar on
// import, then re-exports the lean entry (./lean.ts holds the export list).

import "./host-init.js";

export * from "./lean.js";
