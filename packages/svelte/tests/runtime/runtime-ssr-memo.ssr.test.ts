/**
 * #1328: SSR runtime must not re-run the pipeline on every getter read.
 *
 * Seam: createPlotRuntime getters (model / strata / hasCanvas) on the server
 * path (`typeof window === "undefined"`). Client $derived caching is unchanged.
 *
 * Evidence of a pipeline run is a deps.effectiveSpec() read inside resolveModel
 * (that function always reads effectiveSpec before calling runPipeline).
 *
 * Call createPlotRuntime directly: $effect.root does not run its setup body
 * during Svelte SSR, and the factory's $effect registrations are no-ops on
 * the server path anyway.
 */
import { aes, gg, type PortableSpec } from "@ggts-sh/spec";
import { runPipeline } from "@ggts-sh/core";
import { render } from "svelte/server";
import { describe, expect, it, vi } from "vitest";

import { createPlotRuntime } from "../../src/lib/runtime/runtime.svelte.js";
import "../../src/lib/host-init.js";
import RunInComponent from "../fixtures/RunInComponent.svelte";

const minimalSpec: PortableSpec = gg(
  [
    { x: 1, y: 10, cls: "a" },
    { x: 2, y: 20, cls: "b" },
  ],
  aes({ x: "x", y: "y", color: "cls" }),
)
  .geomPoint()
  .spec();

function makeCountingDeps(options?: { zoom?: boolean; initialSpec?: PortableSpec | null }): {
  deps: Parameters<typeof createPlotRuntime>[0];
  runs: () => number;
  setSpec: (spec: PortableSpec | null) => void;
} {
  let runs = 0;
  let spec: PortableSpec | null =
    options?.initialSpec === undefined ? minimalSpec : options.initialSpec;
  const zoomDomains =
    options?.zoom === true ? { x: [0.5, 1.5] as const, y: [5, 15] as const } : null;
  return {
    runs: () => runs,
    setSpec: (next) => {
      spec = next;
    },
    deps: {
      widthProp: () => 480,
      heightProp: () => 320,
      assembled: () => spec,
      effectiveSpec: () => spec,
      effectiveZoomDomains: () => zoomDomains,
      // Each run of the unzoomed plot reads the filters one time.
      effectiveLegendFilters: () => {
        runs += 1;
        return [];
      },
      root: () => null,
      resetZoom: () => {},
      // Getter returns the optional host callback; none registered in this fixture.
      onrender: () => {
        /* no onrender callback */
      },
    },
  };
}

function hammerGetters(runtime: ReturnType<typeof createPlotRuntime>): void {
  // ~20 getter reads is the issue's reported SSR render shape (model + strata
  // + hasCanvas interleaved the way markup and host deriveds hit them).
  for (let i = 0; i < 7; i++) {
    void runtime.model;
    void runtime.strata;
    void runtime.hasCanvas;
  }
}

describe("createPlotRuntime SSR pipeline memo (#1328)", () => {
  it("runs the model resolve once across many model/strata/hasCanvas reads", () => {
    expect(typeof window).toBe("undefined");

    const { deps, runs } = makeCountingDeps();
    const runtime = createPlotRuntime(deps);

    hammerGetters(runtime);

    // One resolveModel per SSR pass — not one per getter read.
    expect(runs()).toBe(1);
    expect(runtime.model).not.toBeNull();
    expect(runtime.strata.length).toBeGreaterThan(0);
    expect(runtime.hasCanvas).toBe(false);
    // Stable identity: later reads return the same memoized model.
    const first = runtime.model;
    const second = runtime.model;
    expect(first).toBe(second);
  });

  it("still resolves once when zoom forces the baseline + effective pipeline pair", () => {
    expect(typeof window).toBe("undefined");

    const { deps, runs } = makeCountingDeps({ zoom: true });
    const runtime = createPlotRuntime(deps);

    hammerGetters(runtime);

    // resolveModel still enters once; the zoom baseline is a second runPipeline
    // inside that single resolve, not a second resolve from getter thrash.
    expect(runs()).toBe(1);
    expect(runtime.model).not.toBeNull();
  });

  it.each([false, true])(
    "does not latch an early null before children register a real spec (zoom: %s)",
    (zoom) => {
      expect(typeof window).toBe("undefined");

      // Mimic the empty-registry window: first reads see null assembled, later
      // reads (after declaration children register) see the complete spec.
      const { deps, runs, setSpec } = makeCountingDeps({
        initialSpec: null,
        zoom,
      });
      const run = vi.fn(() => {
        const runtime = createPlotRuntime(deps);

        expect(runtime.model).toBeNull();
        expect(runtime.strata).toEqual([]);
        expect(runtime.hasCanvas).toBe(false);
        expect(runs()).toBe(0);

        setSpec(minimalSpec);
        hammerGetters(runtime);

        // After the first non-null resolve, thrashing does not re-run the pipeline.
        expect(runtime.model).not.toBeNull();
        expect(runtime.model!.candidates.size).toBe(2);
        expect(runs()).toBe(1);
        // The unzoomed run saw the late spec too.
        const { baseline, effective } = runtime.model!.domains;
        expect(baseline).toEqual(
          zoom
            ? runPipeline(minimalSpec, { width: 480, height: 320 }).domains.effective
            : effective,
        );
      });
      void render(RunInComponent, { props: { run } }).body;
      expect(run).toHaveBeenCalledOnce();
    },
  );
});
