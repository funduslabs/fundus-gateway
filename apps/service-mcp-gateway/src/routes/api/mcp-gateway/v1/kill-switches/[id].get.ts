import { JSON_API_MEDIA_TYPE, readValidatedPath, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { getKillSwitch } from "../../../../../modules/killSwitches/services/getKillSwitch.ts";
import { killSwitchesDocumentSchema } from "../../../../../modules/killSwitches/schemas/killSwitchesDocumentSchema.ts";
import { killSwitchPathSchema } from "../../../../../modules/killSwitches/schemas/killSwitchPathSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getKillSwitch",
    tags: ["kill-switches"],
    summary: "Get a kill switch",
    description:
      "One kill switch: what it stops, who triggered and released it, when and why. Readable with `mcp-gateway.use_kill_switch`; without it the caller is refused with `403` before anything is looked up, and a kill switch that is missing or of another tenant is `404`.",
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
      { $ref: "#/components/parameters/Id" },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/KillSwitchesDocument" } },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use_kill_switch",
    "x-fundus-events": [],
  },
});

/** `GET /v1/kill-switches/{id}`: Get a kill switch. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getKillSwitch"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: killSwitchesDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, killSwitchPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await getKillSwitch(context.value, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
