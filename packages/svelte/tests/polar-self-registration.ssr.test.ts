/**
 * Isolated SSR test: <CoordPolar> self-registers polar and coord-transform without host-init.
 */
import { describe, expect, it } from "vitest";

import PolarSelfRegisterFixture from "./fixtures/PolarSelfRegisterFixture.svelte";
import { renderSsrFixture } from "./helpers/ssr.js";

describe("polar component self-registration (SSR)", () => {
  it("<CoordPolar> renders polar sector paths without host-init or registerPolar()", () => {
    const fixture = renderSsrFixture(PolarSelfRegisterFixture, {});
    expect(fixture.body).toContain("gg-plot");
    expect(fixture.body).toContain("<path");
  });
});
