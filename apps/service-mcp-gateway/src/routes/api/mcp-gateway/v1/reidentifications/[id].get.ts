import { JSON_API_MEDIA_TYPE, readValidatedPath, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { getReidentification } from "../../../../../modules/reidentifications/services/getReidentification.ts";
import { reidentificationPathSchema } from "../../../../../modules/reidentifications/schemas/reidentificationPathSchema.ts";
import { reidentificationsDocumentSchema } from "../../../../../modules/reidentifications/schemas/reidentificationsDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getReidentification",
    tags: ["reidentifications"],
    summary: "Get a re-identification",
    description:
      "One re-identification with its reason, cited records, decision and deadline (`expiresAt`), never the identity. Readable only by a person with `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`; anyone else, such as a service account, is refused with `403` `permission_missing` before anything is looked up, and a re-identification that is missing or of another tenant is `404`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[reidentifications]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `reidentifications` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/Id" },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ReidentificationsDocument" } },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.reidentify_audit",
    "x-fundus-events": [],
  },
});

/** `GET /v1/reidentifications/{id}`: Get a re-identification. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getReidentification"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: reidentificationsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, reidentificationPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await getReidentification(context.value, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
