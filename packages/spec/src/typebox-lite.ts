/**
 * Narrow TypeBox constructor subset used by `@ggts-sh/spec` declarations.
 *
 * Importing individual constructors from `typebox/type` (and constructing
 * string-keyed `Type.Record(Type.String(), V)` directly without pulling
 * TypeBox's `Script`/`TemplateLiteral` instantiation engine) trims ~100 KB raw
 * from full-bundle consumers while emitting identical JSON Schema objects and
 * preserving full TypeBox `Static<>` inference.
 */
import {
  Array,
  Boolean,
  Cyclic,
  Integer,
  Intersect,
  Literal,
  Never,
  Null,
  Number,
  Object as TypeObject,
  Optional,
  Ref,
  String,
  Union,
  type TObjectOptions,
  type TRecord,
  type TSchema,
  type TString,
  type TStringKey,
} from "typebox/type";

function StringRecord<T extends TSchema>(
  key: TString,
  value: T,
  options?: TObjectOptions,
): TRecord<TStringKey, T> {
  const keyRec = key as unknown as Record<string, unknown>;
  if (
    keyRec["minLength"] !== undefined ||
    keyRec["maxLength"] !== undefined ||
    keyRec["format"] !== undefined
  ) {
    throw new Error("typebox-lite: StringRecord key only supports plain string or pattern");
  }
  const pattern = typeof keyRec["pattern"] === "string" ? keyRec["pattern"] : "^.*$";
  const schema = {
    type: "object",
    patternProperties: { [pattern]: value },
    ...options,
  };
  Object.defineProperty(schema, "~kind", {
    value: "Record",
    enumerable: false,
    configurable: true,
    writable: true,
  });
  return schema as unknown as TRecord<TStringKey, T>;
}

/** Narrow drop-in subset of `Type` from `typebox`. */
const Type = {
  Array,
  Boolean,
  Cyclic,
  Integer,
  Intersect,
  Literal,
  Never,
  Null,
  Number,
  Object: TypeObject,
  Optional,
  Record: StringRecord,
  Ref,
  String,
  Union,
} as const;

export default Type;
export type { TLiteral, TSchema } from "typebox/type";
