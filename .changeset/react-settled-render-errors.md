---
"@ggts-sh/react": patch
---

Defer client render-time pipeline and validation errors in `@ggts-sh/react` until layout effects settle the layer registry. Swapping or removing grammar children in the same render as dependent plot props, or revealing hidden `<Activity>` grammar children with dependent props such as controlled `zoom`, now renders the committed children without throwing. Errors that still apply after layout effects settle still reach the nearest error boundary, and SSR still throws synchronously during `renderToString`.

Migration: none.
