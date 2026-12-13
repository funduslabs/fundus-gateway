import { jsonApiMediaType, readValidatedQuery } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../http/readRequestContext.ts";
import {
  listReidentifications,
  listReidentificationsQuerySchema,
  reidentificationsListDocumentSchema,
} from "../../../modules/reidentifications/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listReidentifications",
    tags: ["reidentifications"],
    summary: "List the re-identifications",
    description:
      "The tenant's re-identifications with their reason, cited records and decision, never an identity. Readable only by a person with `mcp_gateway.reidentify_audit` and `mcp_gateway.read_audit`; anyone else is refused with `403` (a service account with `person_required`), so holders of `mcp_gateway.read_audit` alone cannot tell whether a pseudonym was re-identified (ADR 0003 §3.7). Default order: newest first.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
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
    "x-fundus-permission": "mcp_gateway.reidentify_audit and mcp_gateway.read_audit",
    "x-fundus-events": [],
  },
});

/** `GET /v1/reidentifications`: List the re-identifications. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listReidentifications"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: reidentificationsListDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const query = await readValidatedQuery(event, { schema: listReidentificationsQuerySchema });
    return listReidentifications(readRequestContext(event), query);
  },
});
