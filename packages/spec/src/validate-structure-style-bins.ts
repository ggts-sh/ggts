/**
 * Structural well-formedness for binned numeric/finite style scales.
 * Mirrors runtime checks in scale-style-numeric.ts / scale-style-finite.ts:
 * authored breaks must be finite + strictly increasing, and when both domain
 * and breaks are authored their endpoints must agree.
 *
 * Independent of parseFailure and of data — recovery bounds must themselves
 * be valid or the runtime throws style-binned-breaks / style-domain-invalid.
 */
import type { SpecError } from "./errors.js";
import { cellToNumber } from "./primitives.js";
import {
  extractScaleTemporalConfig,
  getRegisteredTemporalBoundResolver,
  parseExplicitDomainBounds,
  parseLeanTemporalBoundForConfig,
  parseMonotonicBinnedBounds,
  type TemporalBoundResolver,
} from "./scale-temporal-config.js";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const BINNED_STYLE_AESTHETICS = ["size", "linewidth", "alpha", "shape", "linetype"] as const;

function nonTemporalSemantic(value: unknown): number | null {
  const numeric = cellToNumber(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function boundaryParserFor(
  config: Record<string, unknown>,
  resolveTemporalBound: TemporalBoundResolver,
): ((value: unknown) => number | null) | null {
  const setup = extractScaleTemporalConfig(config);
  if (!setup.requestsTemporal) return nonTemporalSemantic;
  // Schema-invalid temporal inputs still reach structure checks; defer rather
  // than throw inside the temporal helpers (same gate as data-aware checks).
  if (!setup.inputsUsable) return null;
  return (value) => resolveTemporalBound(value, setup);
}

function resolveBoundParser(override: TemporalBoundResolver | undefined): TemporalBoundResolver {
  return override ?? getRegisteredTemporalBoundResolver() ?? parseLeanTemporalBoundForConfig;
}

/**
 * Config-only checks for binned size/linewidth/alpha/shape/linetype scales.
 * Runs whenever the scale object is schema-valid (same cadence as color
 * structural checks).
 */
export function binnedStyleScaleStructuralErrors(
  scales: Record<string, unknown>,
  resolveTemporalBound?: TemporalBoundResolver,
): SpecError[] {
  const resolver = resolveBoundParser(resolveTemporalBound);
  const errors: SpecError[] = [];
  for (const aesthetic of BINNED_STYLE_AESTHETICS) {
    const config = scales[aesthetic];
    if (!isRecord(config) || config["type"] !== "binned") continue;

    const authoredBreaks = Array.isArray(config["breaks"]) ? config["breaks"] : undefined;
    if (authoredBreaks === undefined) continue;

    // Schema already enforces minItems: 2; still guard for partial schema paths.
    if (authoredBreaks.length < 2) {
      errors.push({
        code: "scale-binned-breaks",
        path: `/scales/${aesthetic}/breaks`,
        message: `The ${aesthetic} boundaries must be finite and strictly increasing.`,
        fix: {
          description: "Provide at least two strictly increasing boundary values.",
          example: [0, 10, 20],
        },
      });
      continue;
    }

    const parseBound = boundaryParserFor(config, resolver);
    const breakSemantics =
      parseBound === null ? null : parseMonotonicBinnedBounds(authoredBreaks, parseBound);
    if (breakSemantics === null) {
      errors.push({
        code: "scale-binned-breaks",
        path: `/scales/${aesthetic}/breaks`,
        message: `The ${aesthetic} boundaries must be finite and strictly increasing.`,
        fix: {
          description:
            "Provide 2+ strictly increasing boundaries that parse under the scale's parser.",
          example:
            aesthetic === "size" || aesthetic === "linewidth" || aesthetic === "alpha"
              ? [0, 10, 20]
              : [0, 1, 2],
        },
      });
      // Malformed breaks are the primary diagnostic; skip domain agreement.
      continue;
    }

    const domain = Array.isArray(config["domain"]) ? config["domain"] : undefined;
    if (domain === undefined || domain.length !== 2 || parseBound === null) continue;

    const domainSemantics = parseExplicitDomainBounds(domain, parseBound).bounds;
    if (domainSemantics === null) {
      // Unparseable domain is a separate runtime style-domain-invalid path; the
      // censor-recovery check covers type-mismatch. Only emit agreement here when
      // both sides fully resolve.
      continue;
    }

    const first = breakSemantics[0]!;
    const last = breakSemantics.at(-1)!;
    if (domainSemantics[0] !== first || domainSemantics[1] !== last) {
      errors.push({
        code: "scale-binned-domain",
        path: `/scales/${aesthetic}/domain`,
        message: `The ${aesthetic} binned domain must match its first and last boundaries.`,
        fix: {
          description: "Set domain to the first and last break values, or omit domain.",
          example: [first, last],
        },
      });
    }
  }
  return errors;
}
