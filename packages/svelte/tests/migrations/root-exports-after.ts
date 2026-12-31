/** Migration fixture: the replacement imports in the 0.64 to 0.65 upgrade note. */
import { assemblePortableSpec } from "@ggts-sh/compose";
import { sceneToSVGString } from "@ggts-sh/core/headless";
import { normalizeInteractionConfig } from "@ggts-sh/core/interaction";
import { planTemporalAxis } from "@ggts-sh/core/temporal";
import schema from "@ggts-sh/spec/schema/v0.json";
import { parseTemporalColumn } from "@ggts-sh/spec/temporal-core";

export const replacements = {
  assemblePortableSpec,
  normalizeInteractionConfig,
  parseTemporalColumn,
  planTemporalAxis,
  sceneToSVGString,
  schema,
};
