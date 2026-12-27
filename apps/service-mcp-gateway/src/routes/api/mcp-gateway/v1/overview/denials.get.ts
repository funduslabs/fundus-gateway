import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { denialsOverviewsDocumentSchema } from "../../../../../modules/overview/schemas/denialsOverviewsDocumentSchema.ts";
import { getDenialsOverview } from "../../../../../modules/overview/services/getDenialsOverview.ts";
import { denialsOverviewQuerySchema } from "../../../../../modules/overview/schemas/denialsOverviewQuerySchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getDenialsOverview",
    tags: ["overview"],
    summary: "Count what was blocked",
    description:
      '"What was blocked?" for the console\'s overview: the denied calls of a time range from the audit records, in total and per reason, per server and per tool, most calls first, the ten servers and tools with the most. Callers are counted by pseudonym or service account (`people`) and never named. Server and tool names are their current names, shown to callers who may read servers (`manage_servers`, `approve_servers` or `use_kill_switch`) and `null` otherwise or once removed. The range is `[filter[from], filter[to])` (timestamps to the millisecond at most), by default the seven days before now, and at most 92 days (`400`). Needs `mcp-gateway.read_audit`.',
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[denials-overviews]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `denials-overviews` to return; the others are left out.",
      },
      {
        name: "filter[from]",
        in: "query",
        schema: { type: "string", format: "date-time" },
        description: "Start of the range, inclusive; seven days before its end when left out.",
      },
      {
        name: "filter[to]",
        in: "query",
        schema: { type: "string", format: "date-time" },
        description: "End of the range, exclusive; now when left out.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/DenialsOverviewsDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.read_audit",
    "x-fundus-events": [],
  },
});

/** `GET /v1/overview/denials`: Count what was blocked. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getDenialsOverview"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: denialsOverviewsDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: denialsOverviewQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const overview = await getDenialsOverview(context.value, query.value);
    if (!overview.isOk) throw toHttpError(overview.error);
    return overview.value;
  },
});
