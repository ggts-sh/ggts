import type { ExampleManifestEntry } from "../../../../../examples/manifest.js";
import { GALLERY_PREVIEWS } from "../generated/gallery-previews.js";

export interface GalleryEntry extends ExampleManifestEntry {
  previewPath: string;
  previewWidth: number;
  previewHeight: number;
  /** The background color of the chart. The card around the preview has the same color. */
  paper: string;
  /** False when the rendered chart omits `labs.title` and needs a compact HTML caption. */
  hasEmbeddedTitle: boolean;
}

/** The examples on the home page, in order. They are also first in their groups of the gallery. */
export const FEATURED_EXAMPLES = [
  "path/trajectory",
  "hex/basic",
  "area/stacked",
  "jitter/basic",
  "smooth/loess-scatter",
  "facet/ordered-side-strips",
] as const;

/**
 * Internal fixtures kept in the manifest for VR, smoke, and geom-icon tests,
 * excluded from the user-facing gallery catalog.
 */
export const INTERNAL_GALLERY_FIXTURES: ReadonlySet<string> = new Set([
  "blank/axes-only",
  "blank/domain-expand",
  "col/long-labels",
  "col/mixed-outlier-labels",
  "crossbar/boxes",
  "errorbar/caps",
  "jitter/spread",
  "label/basic",
  "linerange/stems",
  "pointrange/midpoints",
  "qq/cloud",
  "qq_line/match",
  "rug/ticks",
  "spoke/rays",
  "step/stairs",
  "text/labels",
]);

/** Examples whose rendered preview carries no baked-in `labs.title`. */
const UNTITLED_EXAMPLES: ReadonlySet<string> = new Set(["showcase/kyoto-sakura"]);

export function previewFor(id: string): (typeof GALLERY_PREVIEWS)[number] {
  const preview = GALLERY_PREVIEWS.find((candidate) => candidate.id === id);
  if (preview === undefined) throw new Error(`Missing generated preview for ${id}`);
  return preview;
}

export function toGalleryEntry(entry: ExampleManifestEntry): GalleryEntry {
  const { path, width, height, paper } = previewFor(entry.id);
  return {
    ...entry,
    previewPath: path,
    previewWidth: width,
    previewHeight: height,
    paper,
    hasEmbeddedTitle: !UNTITLED_EXAMPLES.has(entry.id),
  };
}

/** User-facing gallery examples with previews: featured examples first, then manifest order. */
export function galleryCatalog(examples: readonly ExampleManifestEntry[]): GalleryEntry[] {
  const publicExamples = examples.filter((entry) => !INTERNAL_GALLERY_FIXTURES.has(entry.id));
  const featured = new Set<string>(FEATURED_EXAMPLES);
  return [
    ...FEATURED_EXAMPLES.map((id) => publicExamples.find((entry) => entry.id === id)!),
    ...publicExamples.filter((entry) => !featured.has(entry.id)),
  ].map((entry) => toGalleryEntry(entry));
}
