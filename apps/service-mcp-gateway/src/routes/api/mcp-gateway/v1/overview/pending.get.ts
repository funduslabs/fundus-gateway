import { jsonApiMediaType, toHttpError } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../http/middlewares/authenticatedOperation.ts";
import { operationResponses } from "../../../../../http/middlewares/operationResponses.ts";
import { readRequestContext } from "../../../../../http/readRequestContext.ts";
import { getPendingOverview } from "../../../../../modules/overview/services/getPendingOverview.ts";
import { pendingOverviewsDocumentSchema } from "../../../../../modules/overview/schemas/pendingOverviewsDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getPendingOverview",
    tags: ["overview"],
    summary: "Count what waits for the caller's decision",
    description:
      '"What is waiting for me?" for the console\'s overview: the open approval requests of servers and of tools with the oldest of each, for a caller with `mcp-gateway.approve_servers`, and the re-identifications other people requested, for a person with `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`. Needs `mcp-gateway.use`. A part the caller may not decide is `null`; a caller who may decide neither is `403`. Who asked is never shown.',
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[pending-overviews]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `pending-overviews` to return; the others are left out.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/PendingOverviewsDocument" } },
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

/** `GET /v1/overview/pending`: Count what waits for the caller's decision. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getPendingOverview"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: pendingOverviewsDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const overview = await getPendingOverview(context.value);
    if (!overview.isOk) throw toHttpError(overview.error);
    return overview.value;
  },
});
