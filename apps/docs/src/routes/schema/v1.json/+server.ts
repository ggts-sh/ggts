/**
 * /schema/v1.json — the PortableSpec JSON Schema. It serves the committed
 * artifact that the @ggts-sh/spec package ships, so the two cannot differ. A
 * spec test compares that artifact with a fresh TypeBox build.
 */
import schema from "@ggts-sh/spec/schema/v1.json";

export const prerender = true;

export function GET(): Response {
  return new Response(JSON.stringify(schema, null, 2) + "\n", {
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}
