/**
 * performance.measure instrumentation (plan: "Benchmarks — instrumented from the
 * walking skeleton"). Guarded so the pipeline stays pure and runs in
 * environments without the performance API (older workers, exotic runtimes).
 */

interface PerfLike {
  now(): number;
  measure(name: string, options: { start: number }): unknown;
}

function perfOrNull(): PerfLike | null {
  const p = (globalThis as { performance?: unknown }).performance;
  if (typeof p === "object" && p !== null && typeof (p as PerfLike).measure === "function") {
    return p as PerfLike;
  }
  return null;
}

const perf = perfOrNull();

/** Start time for {@link perfStage}. */
export function perfNow(): number {
  return perf?.now() ?? 0;
}

/**
 * Measure `ggts:<stage>` from `start` until now; never throws. The browser
 * keeps each entry, so a stage writes one measure and no marks.
 */
export function perfStage(name: string, start: number): void {
  try {
    perf?.measure(name, { start });
  } catch {
    // An old browser accepts only mark names here.
  }
}
