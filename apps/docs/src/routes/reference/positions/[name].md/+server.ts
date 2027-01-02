/** `/reference/positions/<name>.md`: raw Markdown copy of a position reference page. */
import { detailEntries, detailResponse } from "$lib/server/reference-detail-md";

import type { EntryGenerator, RequestHandler } from "./$types";

export const prerender = true;
export const entries: EntryGenerator = () => detailEntries("positions");
export const GET: RequestHandler = ({ params }) => detailResponse("positions", params.name);
