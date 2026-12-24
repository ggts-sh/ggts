import type { AesInput } from "./normalize.js";

// In its own file: beside GGBuilder, a bundler keeps the validator for each user of aes().
/**
 * Identity helper for aesthetic mappings, mirroring ggplot2's aes(). Accepts
 * the bare-string shorthand ('displ' means { field: 'displ' }); the shorthand
 * is canonicalized away by normalize() and never reaches the JSON Schema.
 */
export function aes(mapping: AesInput): AesInput {
  return mapping;
}
