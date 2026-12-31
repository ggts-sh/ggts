/**
 * Named-defs module surface.
 * `.Import(key)` returns a Cyclic schema rooted at `key` (`$defs` + `$ref`),
 * matching the TypeBox 0.x Module.Import JSON shape used by the artifact
 * emitter and by Value.Check / Value.Errors.
 *
 * Type inference uses `Static<>` on `SpecDeclarations` (not Cyclic Import):
 * Cyclic's Static<> collapses large graphs to `never` under TypeScript 6.
 * We avoid `Type.Module(SpecDeclarations)` for Static extraction — the Module
 * surface hits TS7056 on composite .d.ts emit once geom unions grow large.
 *
 * Build the `$defs` graph once (rooted at PlotSpec) and re-root by swapping
 * `$ref` — Type.Cyclic(decls, key) per import would rebuild the full graph
 * at module load. The root graph, the re-root helper, and `SpecModule` share
 * one `$defs` bag and stay together here (`schema-types.ts` is type-level only).
 */
import Type, { type TSchema } from "./typebox-lite.js";

import { SpecDeclarations } from "./schema-declarations.js";

const SpecDefsRoot = Type.Cyclic(SpecDeclarations, "PlotSpec");

/** Cyclic schema: shared `$defs` bag + root `$ref` (TypeBox 0.x Import shape). */
type SpecImportSchema = {
  $defs: (typeof SpecDefsRoot)["$defs"];
  $ref: string;
} & TSchema;

function reRootSpec(key: keyof typeof SpecDeclarations): SpecImportSchema {
  // One shared `$defs` graph; only the root `$ref` changes per import.
  const schema: SpecImportSchema = {
    $defs: SpecDefsRoot.$defs,
    $ref: key,
  };
  return schema;
}

export const SpecModule = {
  // oxlint-disable-next-line typescript/no-unnecessary-type-parameters -- preserves TypeBox 0.x instantiation-expression compatibility
  Import<Key extends keyof typeof SpecDeclarations>(key: Key): SpecImportSchema {
    return reRootSpec(key);
  },
};

/** The root schema: the artifact, the generated validator, and `validate()` start from it. */
export const PlotSpecSchema = SpecModule.Import("PlotSpec");
