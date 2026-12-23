// Async Svelte updates a list before $effect.pre runs, so the marks are still raised at that moment.
import "svelte/internal/flags/async";
import { describe } from "vitest";

import { paintOrderCases } from "./batch-focus-order.cases.js";

describe("paint order of focused marks with async Svelte", () => {
  paintOrderCases();
});
