import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../services/readRequestContext.ts";
import { listWouldBeDenials } from "../../../../modules/audit/services/listWouldBeDenials.ts";
import { listWouldBeDenialsQuerySchema } from "../../../../modules/audit/schemas/listWouldBeDenialsQuerySchema.ts";
import { wouldBeDenialsListDocumentSchema } from "../../../../modules/audit/schemas/wouldBeDenialsListDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listWouldBeDenials",
    tags: ["audit"],
    summary: "Count what enforcement would have blocked",
    description:
      "The tool calls that observe mode let through although the caller lacks `mcp_gateway/tool#call`, in a time range: per tool (`groupBy=tool`, the default) or per server (`groupBy=server`), most calls first, each with its calls, distinct callers and first and last call, and the totals over the range in `meta`. Counted from the audit records (`decision` `observed`), so callers are counted by pseudonym or service account and never named or grouped by team. The range is `[filter[from], filter[to])` (timestamps to the millisecond at most), by default the seven days before now, and at most 92 days (`400`). A page of at most 1000 groups; `meta.hasMoreGroups` tells when there were more, and `meta` counts over all of them. Pass `filter[to]` to page through a range that does not move. Needs `mcp-gateway.read_audit`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[would-be-denials]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `would-be-denials` to return; the others are left out.",
      },
      {
        name: "filter[from]",
        in: "query",
        schema: { type: "string", format: "date-time" },
        description: "Start of the range, inclusive; seven days before its end when left out.",
      },
      {
        name: "filter[to]",
        in: "query",
        schema: { type: "string", format: "date-time" },
        description: "End of the range, exclusive; now when left out.",
      },
      {
        name: "filter[server]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated server ids.",
      },
      {
        name: "groupBy",
        in: "query",
        schema: { type: "string", enum: ["tool", "server"], default: "tool" },
        description: "Count per tool or per server.",
      },
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/WouldBeDenialsListDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.read_audit",
    "x-fundus-events": [],
  },
});

/** `GET /v1/would-be-denials`: Count what enforcement would have blocked. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listWouldBeDenials"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: wouldBeDenialsListDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: listWouldBeDenialsQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listWouldBeDenials(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
