import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { killSwitchesListDocumentSchema } from "../../../../../modules/killSwitches/schemas/killSwitchesListDocumentSchema.ts";
import { listKillSwitches } from "../../../../../modules/killSwitches/services/listKillSwitches.ts";
import { listKillSwitchesQuerySchema } from "../../../../../modules/killSwitches/schemas/listKillSwitchesQuerySchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listKillSwitches",
    tags: ["kill-switches"],
    summary: "List the kill switches",
    description:
      "The tenant's kill switches, active and past, with who triggered and released them, when and why. `filter[status]=active,releasing` lists what stops something now. Readable with `mcp-gateway.use_kill_switch`; without it it is `403`. A kill switch goes with its server or tool when that is removed. Default order: newest first.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[kill-switches]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `kill-switches` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
      {
        name: "filter[status]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated statuses (`active`, `releasing`, `released`).",
      },
      {
        name: "filter[scope]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated scopes (`server`, `tool`, `person`).",
      },
      {
        name: "filter[server]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated server ids: kill switches of the server and of its tools.",
      },
      {
        name: "filter[tool]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated tool ids.",
      },
      {
        name: "filter[person]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated user or service account ids of stopped persons.",
      },
      {
        name: "sort",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated, `-` for descending. Fields: `triggeredAt`.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/KillSwitchesListDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use_kill_switch",
    "x-fundus-events": [],
  },
});

/** `GET /v1/kill-switches`: List the kill switches. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listKillSwitches"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: killSwitchesListDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: listKillSwitchesQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listKillSwitches(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
