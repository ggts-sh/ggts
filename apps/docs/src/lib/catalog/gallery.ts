import type { ExampleManifestEntry } from "../../../../../examples/manifest.js";
import { GALLERY_PREVIEWS } from "../generated/gallery-previews.js";

export interface GalleryEntry extends ExampleManifestEntry {
  previewPath: string;
  /** The background color of the chart. The card around the preview has the same color. */
  paper: string;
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

export function previewFor(id: string): (typeof GALLERY_PREVIEWS)[number] {
  const preview = GALLERY_PREVIEWS.find((candidate) => candidate.id === id);
  if (preview === undefined) throw new Error(`Missing generated preview for ${id}`);
  return preview;
}

/** Every example with its preview: the featured examples, then the others in manifest order. */
export function galleryCatalog(examples: readonly ExampleManifestEntry[]): GalleryEntry[] {
  const featured = new Set<string>(FEATURED_EXAMPLES);
  return [
    ...FEATURED_EXAMPLES.map((id) => examples.find((entry) => entry.id === id)!),
    ...examples.filter((entry) => !featured.has(entry.id)),
  ].map((entry) => {
    const { path, paper } = previewFor(entry.id);
    return { ...entry, previewPath: path, paper };
  });
}
