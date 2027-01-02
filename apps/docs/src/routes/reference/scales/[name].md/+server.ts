/** `/reference/scales/<name>.md`: raw Markdown copy of a scale reference page. */
import { detailEntries, detailResponse } from "$lib/server/reference-detail-md";

import type { EntryGenerator, RequestHandler } from "./$types";

export const prerender = true;
export const entries: EntryGenerator = () => detailEntries("scales");
export const GET: RequestHandler = ({ params }) => detailResponse("scales", params.name);
