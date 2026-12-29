export interface BundleChunkLike {
  readonly type: "chunk";
  readonly fileName: string;
  readonly isEntry: boolean;
  readonly imports: readonly string[];
  readonly modules: Record<string, unknown>;
}

/**
 * Partition Vite/Rolldown output chunks into the entry chunk's transitive
 * static-import closure and async-only chunks.
 */
export function partitionChunkClosure(
  outputs: readonly { type: string }[],
  preferredEntry?: string,
): {
  initialChunks: BundleChunkLike[];
  asyncChunks: BundleChunkLike[];
} {
  const chunks = outputs.filter((item): item is BundleChunkLike => item.type === "chunk");
  const entry =
    chunks.find((chunk) => chunk.fileName === preferredEntry) ??
    chunks.find((chunk) => chunk.isEntry) ??
    chunks[0];
  if (entry === undefined) throw new Error("expected a chunk output");

  const byFile = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const initialFiles = new Set<string>();
  const visit = (fileName: string): void => {
    if (initialFiles.has(fileName)) return;
    initialFiles.add(fileName);
    const chunk = byFile.get(fileName);
    if (chunk === undefined) return;
    for (const imp of chunk.imports) visit(imp);
  };
  visit(entry.fileName);

  const initialChunks: BundleChunkLike[] = [];
  const asyncChunks: BundleChunkLike[] = [];
  for (const chunk of chunks) {
    if (initialFiles.has(chunk.fileName)) initialChunks.push(chunk);
    else asyncChunks.push(chunk);
  }
  return { initialChunks, asyncChunks };
}
