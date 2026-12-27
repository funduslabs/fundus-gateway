import {
  JSON_API_MEDIA_TYPE,
  readValidatedHeaders,
  readValidatedRequestBody,
  toHttpError,
} from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { ifMatchHeadersSchema } from "../../../../../modules/servers/schemas/ifMatchHeadersSchema.ts";
import { toursDocumentSchema } from "../../../../../modules/tours/schemas/toursDocumentSchema.ts";
import { toursUpdateDocumentSchema } from "../../../../../modules/tours/schemas/toursUpdateDocumentSchema.ts";
import { updateTour } from "../../../../../modules/tours/services/updateTour.ts";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";

defineRouteMeta({
  openAPI: {
    operationId: "updateTour",
    tags: ["me"],
    summary: "Store how far the caller got in the guided tour",
    description:
      "Stores where the caller stands in the guided tour, always as a whole: `status`, `focus`, a `step` of that focus and how they made their own tool call. `running` after `left` with the same focus and step continues the tour, otherwise it starts one. Emits `mcp-gateway.tour.started`, `mcp-gateway.tour.tool_called` for the first own call, `mcp-gateway.tour.step_reached` for a step further on, `mcp-gateway.tour.left` and `mcp-gateway.tour.finished`; their actor is the gateway, so they name nobody, and nobody sees them in realtime. Going back emits nothing. A focus, step or other value the tour does not have is `400`. A service account takes no tour (`403`).",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/IfMatch" }],
    requestBody: {
      required: true,
      content: {
        "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ToursUpdateDocument" } },
      },
    },
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ToursDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "412": { $ref: "#/components/responses/PreconditionFailed" },
      "422": {
        description: "The document names another person's tour (`code`: `validation_failed`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "428": { $ref: "#/components/responses/PreconditionRequired" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use",
    "x-fundus-events": [
      "mcp-gateway.tour.started",
      "mcp-gateway.tour.step_reached",
      "mcp-gateway.tour.tool_called",
      "mcp-gateway.tour.left",
      "mcp-gateway.tour.finished",
    ],
  },
});

/** `PATCH /v1/me/tour`: Store how far the caller got in the guided tour. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("updateTour"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: toursDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const headers = readValidatedHeaders(event, ifMatchHeadersSchema);
    if (!headers.isOk) throw toHttpError(headers.error);
    const document = await readValidatedRequestBody(event, {
      contentType: JSON_API_MEDIA_TYPE,
      schema: toursUpdateDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await updateTour(context.value, {
      ifMatch: headers.value["if-match"],
      document: document.value,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
