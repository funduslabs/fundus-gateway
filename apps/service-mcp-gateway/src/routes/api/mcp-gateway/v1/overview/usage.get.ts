import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { getUsageOverview } from "../../../../../modules/overview/services/getUsageOverview.ts";
import { usageOverviewQuerySchema } from "../../../../../modules/overview/schemas/usageOverviewQuerySchema.ts";
import { usageOverviewsDocumentSchema } from "../../../../../modules/overview/schemas/usageOverviewsDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getUsageOverview",
    tags: ["overview"],
    summary: "Count the calls per server and virtual server",
    description:
      '"Which clients access which systems?" for the console\'s overview: the calls of a time range from the audit records, whatever their decision, in total and per server and per virtual server (the endpoint an MCP client is set up with), most calls first, the ten with the most, each with the distinct callers, the denied calls and the calls observe mode let through. Never per MCP client, which can name its only user. Callers are counted by pseudonym or service account and never named. Server names are shown to callers who may read servers, virtual server names to holders of `manage_servers`, `null` otherwise or once removed. The range is `[filter[from], filter[to])`, by default the seven days before now, and at most 31 days (`400`), since it reads every call of the range. Needs `mcp-gateway.read_audit`.',
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[usage-overviews]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `usage-overviews` to return; the others are left out.",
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
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/UsageOverviewsDocument" } },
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

/** `GET /v1/overview/usage`: Count the calls per server and virtual server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getUsageOverview"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: usageOverviewsDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: usageOverviewQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const overview = await getUsageOverview(context.value, query.value);
    if (!overview.isOk) throw toHttpError(overview.error);
    return overview.value;
  },
});
