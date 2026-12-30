---
"@ggts-sh/svelte": patch
---

Compile `<CoordFlip>` and `<CoordCartesian>` in runes mode. They no longer turn on the legacy mode of Svelte in the app, which removes 1.2 KB of legacy runtime code from a bundle that uses them.

Migration: none. The TypeScript type of both components is now `Component`, like the other coord components.
