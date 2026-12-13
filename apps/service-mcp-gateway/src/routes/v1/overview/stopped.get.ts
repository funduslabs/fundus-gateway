import { jsonApiMediaType } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../http/readRequestContext.ts";
import { getStoppedOverview, stoppedOverviewsDocumentSchema } from "../../../modules/overview/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getStoppedOverview",
    tags: ["overview"],
    summary: "Count what is stopped",
    description:
      '"Is anything stopped?" for the console\'s overview (ADR 0031 §5): the kill switches in effect (`active` or `releasing`) per scope with the ten newest of servers and tools, for a caller with `mcp_gateway.use_kill_switch`, and the blocked servers with the ten most recently changed, for a caller who may read servers (`manage_servers`, `approve_servers` or `use_kill_switch`). A part the caller may not read is `null`; a caller who may read neither is `403`. Kill switches of a person are only counted, and no reason is shown, since either may name a person.',
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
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
    "x-fundus-permission":
      "mcp_gateway.use_kill_switch for kill switches; manage_servers, approve_servers or use_kill_switch for blocked servers",
    "x-fundus-events": [],
  },
});

/** `GET /v1/overview/stopped`: Count what is stopped. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getStoppedOverview"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: stoppedOverviewsDocumentSchema },
    }),
  ],
  handler: (event) => getStoppedOverview(readRequestContext(event)),
});
