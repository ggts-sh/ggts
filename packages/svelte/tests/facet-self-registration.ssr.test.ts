/**
 * Isolated SSR test: <FacetWrap> self-registers facets without host-init.
 */
import { describe, expect, it } from "vitest";

import FacetSelfRegisterFixture from "./fixtures/FacetSelfRegisterFixture.svelte";
import { renderSsrFixture } from "./helpers/ssr.js";

describe("facet component self-registration (SSR)", () => {
  it("<FacetWrap> renders faceted panels without host-init or registerFacets()", () => {
    const fixture = renderSsrFixture(FacetSelfRegisterFixture, {});
    expect(fixture.body).toContain("gg-strip");
    expect(fixture.body).toContain("<circle");
  });
});
