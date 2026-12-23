/** Lean pipeline endpoint for renderers that consume only the computed Scene. */
import type { PortableSpec, SpecInput } from "@ggts-sh/spec";

import { EDITION_DEFAULTS_SLIM } from "../editions-slim.js";
import { perfNow, perfStage } from "../perf.js";
import type { Scene } from "../scene.js";

import { finalizeScene } from "./finalize.js";
import { preparePipelineRun, runAtSize } from "./prepare-run.js";
import type { RunOptions } from "./types.js";

export function runScene(spec: SpecInput | PortableSpec, options: RunOptions): Scene {
  const pipelineStart = perfNow();
  const run = preparePipelineRun(spec, {
    ...options,
    editions: options.editions ?? EDITION_DEFAULTS_SLIM,
  });
  const { scene } = finalizeScene(runAtSize(run, options));
  perfStage("ggts:pipeline", pipelineStart);
  return scene;
}
