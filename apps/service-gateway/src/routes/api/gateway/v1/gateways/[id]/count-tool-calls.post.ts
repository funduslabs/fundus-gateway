import {
  JSON_API_MEDIA_TYPE,
  readValidatedPath,
  readValidatedRequestBody,
  toHttpError,
} from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { gatewayPathSchema } from "../../../../../../modules/audit/schemas/gatewayPathSchema.ts";
import { toolCallTotalsCreateDocumentSchema } from "../../../../../../modules/audit/schemas/toolCallTotalsCreateDocumentSchema.ts";
import { toolCallTotalsDocumentSchema } from "../../../../../../modules/audit/schemas/toolCallTotalsDocumentSchema.ts";
import { countToolCalls } from "../../../../../../modules/audit/services/countToolCalls.ts";
import { authenticatedOperation } from "../../../../../../services/authenticatedOperation.ts";
import { idempotency } from "../../../../../../services/idempotency.ts";
import { operationResponses } from "../../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../../services/readRequestContext.ts";

defineRouteMeta({
  openAPI: {
    operationId: "countToolCalls",
    tags: ["audit"],
    summary: "Count the tool calls of a day",
    description:
      "How many tool calls the named users of the organization started on one finished day (UTC) and how they ended, from the audit records: `successful`, `blocked` (a rule or a person refused the call) and `failed` (every other). The three add up to all counted calls. A call that has not ended yet when the day is counted is left out, so ask some minutes after midnight. Only people are counted: a call that a client or agent makes for a person is that person's, and a call of a service account is never counted. A named user who is unknown, deleted or without calls changes nothing and is not reported.\n\n`totals` is `null` when fewer than five of the named users made calls, or when more than 80 % of the calls are of one of them, so that no total describes the work of one person. **A day is counted once.** The same users get the same answer again; a request that names any other users for that day gets `totals` `null`, so that two lists that differ by one person tell nothing about them. The answer never says how many people were counted or why there are no totals. The last seven finished days can be asked for (`400` otherwise).\n\nNeeds `gateway/gateway#count_tool_calls`, which only the service account of a service of the installation holds, while the organization has that service enabled. No person, team, role or service account of the organization can be given it.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "id",
        in: "path",
        required: true,
        schema: { $ref: "#/components/schemas/PlatformId" },
        description:
          "The gateway of the caller's organization, whose id is the organization's; any other is a `404`.",
      },
      { $ref: "#/components/parameters/IdempotencyKey" },
    ],
    requestBody: {
      required: true,
      content: {
        "application/vnd.api+json": {
          schema: { $ref: "#/components/schemas/ToolCallTotalsCreateDocument" },
        },
      },
    },
    responses: {
      "201": {
        description: "The totals of the day, or none",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ToolCallTotalsDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }],
    "x-fundus-permission": "gateway/gateway#count_tool_calls",
    "x-fundus-events": [],
  },
});

/** `POST /v1/gateways/{id}/count-tool-calls`: Count the tool calls of a day. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("countToolCalls"),
    idempotency(),
    operationResponses({
      "201": { contentType: JSON_API_MEDIA_TYPE, schema: toolCallTotalsDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, gatewayPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const document = await readValidatedRequestBody(event, {
      contentType: JSON_API_MEDIA_TYPE,
      schema: toolCallTotalsCreateDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await countToolCalls(context.value, {
      gatewayId: path.value.id,
      document: document.value,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
