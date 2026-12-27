import { JSON_API_MEDIA_TYPE, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { getStoppedOverview } from "../../../../../modules/overview/services/getStoppedOverview.ts";
import { stoppedOverviewsDocumentSchema } from "../../../../../modules/overview/schemas/stoppedOverviewsDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getStoppedOverview",
    tags: ["overview"],
    summary: "Count what is stopped",
    description:
      '"Is anything stopped?" for the console\'s overview: the kill switches in effect (`active` or `releasing`) per scope with the ten newest of servers and tools, for a caller with `mcp-gateway.use_kill_switch`, and the blocked servers with the ten most recently changed, for a caller who may read servers (`manage_servers`, `approve_servers` or `use_kill_switch`). Needs `mcp-gateway.use`. A part the caller may not read is `null`; a caller who may read neither is `403`. Kill switches of a person are only counted, and no reason is shown, since either may name a person.',
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[stopped-overviews]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `stopped-overviews` to return; the others are left out.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/StoppedOverviewsDocument" } },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use",
    "x-fundus-events": [],
  },
});

/** `GET /v1/overview/stopped`: Count what is stopped. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getStoppedOverview"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: stoppedOverviewsDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const overview = await getStoppedOverview(context.value);
    if (!overview.isOk) throw toHttpError(overview.error);
    return overview.value;
  },
});
