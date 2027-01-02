/** `/reference/geoms/<name>.md`: raw Markdown copy of a geom reference page. */
import { detailEntries, detailResponse } from "$lib/server/reference-detail-md";

import type { EntryGenerator, RequestHandler } from "./$types";

export const prerender = true;
export const entries: EntryGenerator = () => detailEntries("geoms");
export const GET: RequestHandler = ({ params }) => detailResponse("geoms", params.name);
