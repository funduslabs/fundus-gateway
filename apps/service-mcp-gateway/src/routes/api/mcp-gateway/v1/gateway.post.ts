import { jsonApiMediaType, toHttpError } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../http/middlewares/authenticatedOperation.ts";
import { idempotency } from "../../../../http/middlewares/idempotency.ts";
import { operationResponses } from "../../../../http/middlewares/operationResponses.ts";
import { readRequestContext } from "../../../../http/readRequestContext.ts";
import { gatewaysDocumentSchema } from "../../../../modules/gateway/schemas/gatewaysDocumentSchema.ts";
import { createGateway } from "../../../../modules/gateway/services/createGateway.ts";

defineRouteMeta({
  openAPI: {
    operationId: "createGateway",
    tags: ["gateway"],
    summary: "Provision the tenant's gateway",
    description:
      "Creates the gateway of the caller's tenant: its record, whose id is the tenant id, and its SpiceDB object `mcp_gateway/gateway:<tenantId>`, which servers point to and the person kill switch is set on. Emits `mcp-gateway.gateway.provisioned`. A tenant has one gateway; provisioning it again is a `409` and changes nothing.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/IdempotencyKey" }],
    responses: {
      "201": {
        description: "Provisioned",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": {
            schema: {
              type: "object",
              required: ["data"],
              properties: {
                data: {
                  type: "object",
                  required: ["type", "id", "attributes"],
                  properties: {
                    type: { type: "string", const: "gateways" },
                    id: { $ref: "#/components/schemas/PlatformId" },
                    attributes: {
                      type: "object",
                      required: ["createdAt"],
                      properties: { createdAt: { $ref: "#/components/schemas/Timestamp" } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "409": {
        description: "The tenant's gateway is provisioned already (`code`: `gateway_exists`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.manage_servers",
    "x-fundus-events": ["mcp-gateway.gateway.provisioned"],
  },
});

/** `POST /v1/gateway`: Provision the tenant's gateway. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("createGateway"),
    idempotency(),
    operationResponses({
      "201": { contentType: jsonApiMediaType, schema: gatewaysDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const created = await createGateway(context.value);
    if (!created.isOk) throw toHttpError(created.error);
    return created.value;
  },
});
