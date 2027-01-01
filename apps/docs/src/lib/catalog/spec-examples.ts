/** The complete JSON specs of the Reference pages. A test validates each one. */
import { CURRENT_EDITION } from "@ggts-sh/spec";

export const LABS_SPEC = `{
  "data": { "values": [{ "quarter": "Q1", "sales": 12 }] },
  "aes": { "x": { "field": "quarter" }, "y": { "field": "sales" } },
  "layers": [{ "geom": "col" }],
  "labs": {
    "title": "Quarterly sales",
    "subtitle": "FY25",
    "caption": "Source: internal ledger",
    "x": "Quarter",
    "y": "Sales (M USD)"
  }
}`;

export const SCHEMA_SPEC = `{
  "$schema": "https://ggts.sh/schema/v1.json",
  "edition": ${String(CURRENT_EDITION)},
  "data": { "values": [{ "quarter": "Q1", "sales": 12 }] },
  "aes": { "x": { "field": "quarter" }, "y": { "field": "sales" } },
  "layers": [{ "geom": "col" }]
}`;
