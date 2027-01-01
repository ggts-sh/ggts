import { expect, it } from "bun:test";

import { validate } from "@ggts-sh/spec";

import * as examples from "../apps/docs/src/lib/catalog/spec-examples.ts";

for (const [name, json] of Object.entries(examples)) {
  it(`${name} is a valid spec`, () => {
    expect(validate(JSON.parse(json), {})).toMatchObject({ ok: true });
  });
}
