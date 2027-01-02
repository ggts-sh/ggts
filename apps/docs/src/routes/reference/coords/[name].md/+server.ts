/** `/reference/coords/<name>.md`: raw Markdown copy of a coord reference page. */
import { detailEntries, detailResponse } from "$lib/server/reference-detail-md";

import type { EntryGenerator, RequestHandler } from "./$types";

export const prerender = true;
export const entries: EntryGenerator = () => detailEntries("coords");
export const GET: RequestHandler = ({ params }) => detailResponse("coords", params.name);
