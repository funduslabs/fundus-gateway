import { jsonApiMediaType, readValidatedPath } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../http/readRequestContext.ts";
import {
  getKillSwitch,
  killSwitchesDocumentSchema,
  killSwitchPathSchema,
} from "../../../modules/kill_switches/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getKillSwitch",
    tags: ["kill-switches"],
    summary: "Get a kill switch",
    description:
      "One kill switch: what it stops, who triggered and released it, when and why. Readable with `mcp_gateway.use_kill_switch`; a kill switch that is missing, of another tenant or not readable is `404`.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/KillSwitchesDocument" } },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway.use_kill_switch",
    "x-fundus-events": [],
  },
});

/** `GET /v1/kill-switches/{id}`: Get a kill switch. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getKillSwitch"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: killSwitchesDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, killSwitchPathSchema);
    return getKillSwitch(readRequestContext(event), path.id);
  },
});
