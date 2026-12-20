import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { listCredentialModes } from "../../../../../modules/credentialModes/services/listCredentialModes.ts";
import { listCredentialModesQuerySchema } from "../../../../../modules/credentialModes/schemas/listCredentialModesQuerySchema.ts";
import { credentialModesListDocumentSchema } from "../../../../../modules/credentialModes/schemas/credentialModesListDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listCredentialModes",
    tags: ["servers"],
    summary: "List the credential modes",
    description:
      "The credential modes a server can be registered with on this installation, the same for every tenant: `none`, `secret_reference`, `stored_secret` and `oauth_per_person`. `secret_reference` is left out when the installation has no secret provider (`secretProvider`), which would refuse every secret reference. Needs `mcp-gateway.manage_servers`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[credential-modes]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `credential-modes` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": {
            schema: { $ref: "#/components/schemas/CredentialModesListDocument" },
          },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.manage_servers",
    "x-fundus-events": [],
  },
});

/** `GET /v1/credential-modes`: List the credential modes. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listCredentialModes"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: credentialModesListDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: listCredentialModesQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listCredentialModes(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
