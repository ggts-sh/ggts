import type { ExampleTask } from "../../../../examples/manifest.js";
import type { GalleryEntry } from "./catalog/gallery.js";

/** An empty value sets no limit. */
export interface GalleryFilter {
  query: string;
  task: ExampleTask | "";
  tag: string;
}

function normalized(value: string): string {
  return value.trim().replaceAll(/\s+/g, " ").toLowerCase();
}

/** The examples of the task, with the tag, that contain each word of the query. */
export function filterGallery(
  entries: readonly GalleryEntry[],
  { query, task, tag }: GalleryFilter,
): GalleryEntry[] {
  const words = normalized(query).split(" ");
  return entries.filter((entry) => {
    if (task !== "" && entry.task !== task) return false;
    if (tag !== "" && !entry.tags.includes(tag)) return false;
    const text = normalized(
      [entry.id, entry.title, entry.description, entry.task, ...entry.tags].join(" "),
    );
    return words.every((word) => text.includes(word));
  });
}

/**
 * `?q=`, `?task=`, and `?tag=`. `unknown` is true if no example has the task or the tag,
 * and for `?category=`, which the gallery had before the tasks.
 */
export function parseGalleryFilter(
  params: URLSearchParams,
  entries: readonly GalleryEntry[],
): { filter: GalleryFilter; unknown: boolean } {
  const task = params.get("task") ?? "";
  const tag = params.get("tag") ?? "";
  const knownTask = entries.find((entry) => entry.task.toLowerCase() === task.toLowerCase())?.task;
  const knownTag = entries.some((entry) => entry.tags.includes(tag));
  return {
    filter: {
      query: params.get("q") ?? "",
      task: knownTask ?? "",
      tag: knownTag ? tag : "",
    },
    unknown:
      (task !== "" && knownTask === undefined) ||
      (tag !== "" && !knownTag) ||
      params.has("category"),
  };
}

/** The parameters of a filter, with the other parameters of the address. */
export function serializeGalleryFilter(
  { query, task, tag }: GalleryFilter,
  current: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  const next = new URLSearchParams(current);
  next.delete("category");
  for (const [key, value] of [
    ["q", query.trim()],
    ["task", task.toLowerCase()],
    ["tag", tag],
  ] as const) {
    next.delete(key);
    if (value !== "") next.set(key, value);
  }
  return next;
}

/**
 * The examples nearest to one example: two points for the same category, and one
 * point for each tag that they share. Equal scores keep the order of the catalog.
 */
export function rankRelatedExamples(
  id: string,
  entries: readonly GalleryEntry[],
  limit = 3,
): GalleryEntry[] {
  const current = entries.find((entry) => entry.id === id);
  if (current === undefined) throw new Error(`The gallery has no example ${id}`);
  const score = (entry: GalleryEntry): number =>
    (entry.category === current.category ? 2 : 0) +
    entry.tags.filter((tag) => current.tags.includes(tag)).length;
  return entries
    .filter((entry) => entry.id !== id)
    .toSorted((left, right) => score(right) - score(left))
    .slice(0, limit);
}
