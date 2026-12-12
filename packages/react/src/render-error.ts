import { useHostLayoutEffect } from "./host-effect.js";
import type { LayerRegistry } from "./registry.js";

export type CapturedError = { readonly error: unknown };

export type CaptureResult<T> =
  | { readonly ok: true; readonly value: T; readonly error: null }
  | { readonly ok: false; readonly value: T; readonly error: CapturedError };

/**
 * Run a render-time plot computation. When `defer` is true (client render whose
 * layout effects will settle the layer registry), capture thrown errors so React
 * can commit child unmounts and reveals before deciding whether the error holds.
 * When `defer` is false (server render or hydration), rethrow synchronously.
 */
export function captureRenderError<T>(run: () => T, fallback: T, defer: boolean): CaptureResult<T> {
  try {
    return { ok: true, value: run(), error: null };
  } catch (error) {
    if (!defer) throw error;
    return { ok: false, value: fallback, error: { error } };
  }
}

export function firstCapturedError(
  ...candidates: readonly (CapturedError | null)[]
): CapturedError | null {
  for (const candidate of candidates) {
    if (candidate !== null) return candidate;
  }
  return null;
}

/** Re-throw a deferred render error once layout effects settle on the same revision. */
export function useThrowSettledError(
  registry: LayerRegistry,
  revision: number,
  deferredError: CapturedError | null,
): void {
  useHostLayoutEffect(() => {
    if (deferredError !== null && registry.getSnapshot() === revision) {
      throw deferredError.error;
    }
  });
}
