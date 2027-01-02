/** `/reference/stats/<name>.md`: raw Markdown copy of a stat reference page. */
import { detailEntries, detailResponse } from "$lib/server/reference-detail-md";

import type { EntryGenerator, RequestHandler } from "./$types";

export const prerender = true;
export const entries: EntryGenerator = () => detailEntries("stats");
export const GET: RequestHandler = ({ params }) => detailResponse("stats", params.name);
