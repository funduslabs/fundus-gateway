import { jsonApiMediaType, readValidatedPath, toHttpError } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../http/middlewares/authenticatedOperation.ts";
import { operationResponses } from "../../../../../../http/middlewares/operationResponses.ts";
import { readRequestContext } from "../../../../../../http/readRequestContext.ts";
import { getServerCredentials } from "../../../../../../modules/servers/services/getServerCredentials.ts";
import { serverCredentialsDocumentSchema } from "../../../../../../modules/servers/schemas/serverCredentialsDocumentSchema.ts";
import { serverPathSchema } from "../../../../../../modules/servers/schemas/serverPathSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getServerCredentials",
    tags: ["servers"],
    summary: "Get the credential configuration of a server",
    description:
      "How the gateway reaches the server's target system: the credential mode set at registration and, for `secret_reference` and `dynamic_secret`, the secret reference (`vault://…`, `azkv://…`) and how the resolved credential is sent upstream; for `stored_secret` whether the secret is stored (`secretStored`) and how it is sent. Never a secret value. With its strong `ETag`, which `updateServerCredentials` needs. Needs `mcp_gateway/server#manage`; a server that is missing, of another tenant or not manageable is `404`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[server-credentials]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `server-credentials` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/Id" },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ServerCredentialsDocument" } },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway/server#manage",
    "x-fundus-events": [],
  },
});

/** `GET /v1/servers/{id}/credentials`: Get the credential configuration of a server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getServerCredentials"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: serverCredentialsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, serverPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await getServerCredentials(context.value, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
