import { jsonApiMediaType, readValidatedQuery } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../../http/readRequestContext.ts";
import {
  approvalsListDocumentSchema,
  listApprovals,
  listApprovalsQuerySchema,
} from "../../../../../modules/approvals/index.ts";
import { orHttpError } from "../../../../../http/orHttpError.ts";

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
    operationResponses({ "200": { contentType: jsonApiMediaType, schema: approvalsListDocumentSchema } }),
  ],
  handler: async (event) => {
    const query = orHttpError(await readValidatedQuery(event, { schema: listApprovalsQuerySchema }));
    return listApprovals(readRequestContext(event), query);
  },
});
