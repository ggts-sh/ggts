/**
 * Isolated SSR test: <CoordTransform> self-registers coord-transform without host-init.
 */
import { describe, expect, it } from "vitest";

import CoordTransformSelfRegisterFixture from "./fixtures/CoordTransformSelfRegisterFixture.svelte";
import { renderSsrFixture } from "./helpers/ssr.js";

describe("coord-transform component self-registration (SSR)", () => {
  it("<CoordTransform> renders transformed coordinates without host-init", () => {
    const fixture = renderSsrFixture(CoordTransformSelfRegisterFixture, {});
    expect(fixture.body).toContain("gg-plot");
    expect(fixture.body).toContain("<circle");
  });
});
