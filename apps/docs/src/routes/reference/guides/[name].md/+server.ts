/** `/reference/guides/<name>.md`: raw Markdown copy of a guide reference page. */
import { detailEntries, detailResponse } from "$lib/server/reference-detail-md";

import type { EntryGenerator, RequestHandler } from "./$types";

export const prerender = true;
export const entries: EntryGenerator = () => detailEntries("guides");
export const GET: RequestHandler = ({ params }) => detailResponse("guides", params.name);
