import { jsonApiMediaType } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, idempotency, operationResponses } from "../../http/middlewares/index.ts";
import { readRequestContext } from "../../http/readRequestContext.ts";
import { gatewaysDocumentSchema, provisionGateway } from "../../modules/gateway/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "provisionGateway",
    tags: ["gateway"],
    summary: "Provision the tenant's gateway",
    description:
      "Creates the gateway of the caller's tenant: its record, whose id is the tenant id, and its SpiceDB object `mcp_gateway/gateway:<tenantId>`, which servers point to and the person kill switch is set on (ADR 0001 §2). Emits `mcp_gateway.gateway_provisioned`. A tenant has one gateway; provisioning it again is a `409` and changes nothing.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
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
                    id: { $ref: "#/components/schemas/Id" },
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
    "x-fundus-permission": "mcp_gateway.manage_servers",
    "x-fundus-events": ["mcp_gateway.gateway_provisioned"],
  },
});

/** `POST /v1/gateway`: Provision the tenant's gateway. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("provisionGateway"),
    idempotency(),
    operationResponses({
      "201": { contentType: jsonApiMediaType, schema: gatewaysDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: (event) => provisionGateway(readRequestContext(event)),
});
