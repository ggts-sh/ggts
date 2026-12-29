/**
 * Facet strip WCAG contrast check, separated from panel-diagnostics.ts so
 * single-panel charts exclude color-contrast.ts.
 */
import { contrastRatio, isTransparentToken } from "../color-contrast.js";

import type { PanelDiagnosticsInput } from "./panel-diagnostics.js";
import type { PipelineWarning } from "./types.js";

/** WCAG AA minimum contrast ratio for normal-sized facet strip text. */
const MIN_STRIP_CONTRAST_RATIO = 4.5;

export function stripContrastWarning({
  panelLayout,
  theme,
}: PanelDiagnosticsInput): PipelineWarning | null {
  if (!panelLayout.strip.show || panelLayout.stripBand <= 0) return null;
  const stripFill = theme?.stripFill;
  const stripText = theme?.stripText;
  if (stripFill === undefined || stripText === undefined) return null;

  // Facet strips paint outside .gg-panel over .gg-paper (not .gg-panel-background).
  // When both stripFill and paper are transparent, the host page provides the surface.
  const paper = theme?.paper;
  const backdrop = paper !== undefined && !isTransparentToken(paper) ? paper : undefined;
  let effectiveBg = stripFill;
  if (isTransparentToken(stripFill)) {
    if (backdrop === undefined) return null;
    effectiveBg = backdrop;
  }

  const ratio = contrastRatio(
    stripText,
    effectiveBg,
    backdrop === undefined ? undefined : { backdrop },
  );
  if (ratio === null || ratio >= MIN_STRIP_CONTRAST_RATIO) return null;

  return {
    code: "strip-contrast-low",
    message:
      `Facet strip text (${stripText}) on strip background (${effectiveBg}) has WCAG contrast ${ratio.toFixed(2)}:1, below the 4.5:1 AA minimum. ` +
      "Set theme.stripText and theme.stripFill to a higher-contrast pair.",
  };
}
