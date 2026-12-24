import { normalizeInteractionConfig as normalizeConfig } from "@ggts-sh/core/interaction";

import type { InteractionConfigInput, ResolvedInteractionConfig } from "./interaction.js";

/** The rules are shared with React. Here, the content of an inspection is a snippet. */
export const normalizeInteractionConfig: <Row, Key>(
  input: InteractionConfigInput<Row, Key>,
  context?: { faceted?: boolean; hasKey?: boolean },
) => ResolvedInteractionConfig<Row, Key> = normalizeConfig;
