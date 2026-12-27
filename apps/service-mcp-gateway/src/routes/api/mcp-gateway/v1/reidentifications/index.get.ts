import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { listReidentifications } from "../../../../../modules/reidentifications/services/listReidentifications.ts";
import { listReidentificationsQuerySchema } from "../../../../../modules/reidentifications/schemas/listReidentificationsQuerySchema.ts";
import { reidentificationsListDocumentSchema } from "../../../../../modules/reidentifications/schemas/reidentificationsListDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listReidentifications",
    tags: ["reidentifications"],
    summary: "List the re-identifications",
    description:
      "The tenant's re-identifications with their reason, cited records and decision, never an identity. Readable only by a person with `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`; anyone else, such as a service account, is refused with `403` `permission_missing`, so holders of `mcp-gateway.read_audit` alone cannot tell whether a pseudonym was re-identified. Default order: newest first.",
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
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
      {
        name: "filter[status]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated statuses (`requested`, `approved`, `rejected`, `revealed`, `closed`); any of them matches.",
      },
      {
        name: "sort",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated, `-` for descending. Field: `createdAt`.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": {
            schema: { $ref: "#/components/schemas/ReidentificationsListDocument" },
          },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.reidentify_audit",
    "x-fundus-events": [],
  },
});

/** `GET /v1/reidentifications`: List the re-identifications. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listReidentifications"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: reidentificationsListDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: listReidentificationsQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listReidentifications(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
