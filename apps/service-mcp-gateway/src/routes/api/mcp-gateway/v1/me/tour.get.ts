import { JSON_API_MEDIA_TYPE, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { toursDocumentSchema } from "../../../../../modules/tours/schemas/toursDocumentSchema.ts";
import { getTour } from "../../../../../modules/tours/services/getTour.ts";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getTour",
    tags: ["me"],
    summary: "Get how far the caller got in the guided tour",
    description:
      "How far the caller got in the guided tour through the console, whose id is the caller's: `not_started`, `running`, `left` or `finished`, with the focus they chose and the step they are at. Only of the caller; nothing in the request can name another person. A service account takes no tour (`403`).",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[tours]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated attributes of `tours` to return; the others are left out.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ToursDocument" } },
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

/** `GET /v1/me/tour`: Get how far the caller got in the guided tour. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getTour"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: toursDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const result = await getTour(context.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
