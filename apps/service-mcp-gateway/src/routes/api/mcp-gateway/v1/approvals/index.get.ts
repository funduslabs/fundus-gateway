import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { approvalsListDocumentSchema } from "../../../../../modules/approvals/schemas/approvalsListDocumentSchema.ts";
import { listApprovals } from "../../../../../modules/approvals/services/listApprovals.ts";
import { listApprovalsQuerySchema } from "../../../../../modules/approvals/schemas/listApprovalsQuerySchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listApprovals",
    tags: ["approvals"],
    summary: "List the approvals",
    description:
      "The tenant's approval requests: what was asked to be approved, by whom and why, and every decision. Needs `mcp-gateway.use` and, to read approvals, `mcp-gateway.manage_servers` or `mcp-gateway.approve_servers` as well; without them it is `403`. Default order: newest first.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[approvals]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `approvals` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
      {
        name: "filter[status]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated statuses (`pending`, `approved`, `rejected`, `withdrawn`, `expired`); any of them matches.",
      },
      {
        name: "filter[subjectType]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated subject types (`servers`, `tools`); any of them matches.",
      },
      {
        name: "filter[subject]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated ids of servers and tools; any of them matches.",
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
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ApprovalsListDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use",
    "x-fundus-events": [],
  },
});

/** `GET /v1/approvals`: List the approvals. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listApprovals"),
    operationResponses({ "200": { contentType: JSON_API_MEDIA_TYPE, schema: approvalsListDocumentSchema } }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: listApprovalsQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listApprovals(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
