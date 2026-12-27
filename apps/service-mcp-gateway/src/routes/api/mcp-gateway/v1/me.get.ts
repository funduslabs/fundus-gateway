import { JSON_API_MEDIA_TYPE, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../services/readRequestContext.ts";
import { callersDocumentSchema } from "../../../../modules/callers/schemas/callersDocumentSchema.ts";
import { getMe } from "../../../../modules/callers/services/getMe.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getMe",
    tags: ["me"],
    summary: "Get the caller",
    description:
      "The caller as the gateway sees it, from the product JWT the platform proxy forwarded: the principal (`id`, a user or a service account), its tenant and, when an application such as an MCP client acts for it, that application's id. It shows that a credential reaches the gateway through the platform, and which tenant and principal the gateway applies.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[callers]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `callers` to return; the others are left out.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: {
          ETag: { $ref: "#/components/headers/ETag" },
          "Cache-Control": { $ref: "#/components/headers/NoStore" },
        },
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
                    type: { type: "string", const: "callers" },
                    id: { $ref: "#/components/schemas/PlatformId" },
                    attributes: {
                      type: "object",
                      required: ["tenantId", "principalType", "actingClientId"],
                      properties: {
                        tenantId: { $ref: "#/components/schemas/PlatformId" },
                        principalType: { type: "string", enum: ["user", "service_account"] },
                        actingClientId: {
                          type: ["string", "null"],
                          description: "The OAuth application acting for the principal, if any.",
                        },
                      },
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
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use",
    "x-fundus-events": [],
  },
});

/** `GET /v1/me`: Get the caller. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getMe"),
    operationResponses({
      "200": {
        contentType: JSON_API_MEDIA_TYPE,
        schema: callersDocumentSchema,
        headers: ["ETag", "Cache-Control"],
      },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const result = await getMe(context.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
