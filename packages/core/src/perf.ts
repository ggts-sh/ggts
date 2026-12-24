/**
 * performance.mark instrumentation (plan: "Benchmarks — instrumented from the
 * walking skeleton"). Guarded so the pipeline stays pure and runs in
 * environments without the performance API (older workers, exotic runtimes).
 */

interface PerfLike {
  now(): number;
  mark(name: string): unknown;
  measure(name: string, start: string | { start: number }, endMark?: string): unknown;
}

function perfOrNull(): PerfLike | null {
  const p = (globalThis as { performance?: unknown }).performance;
  if (
    typeof p === "object" &&
    p !== null &&
    typeof (p as PerfLike).mark === "function" &&
    typeof (p as PerfLike).measure === "function"
  ) {
    return p as PerfLike;
  }
  return null;
}

const perf = perfOrNull();

export function perfMark(name: string): void {
  perf?.mark(name);
}

/** measure `ggts:<stage>` between two prior marks; never throws. */
export function perfMeasure(name: string, startMark: string, endMark: string): void {
  try {
    perf?.measure(name, startMark, endMark);
  } catch {
    // a mark was cleared or never set — instrumentation must never break a render
  }
}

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
