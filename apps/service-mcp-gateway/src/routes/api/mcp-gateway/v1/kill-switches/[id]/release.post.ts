import {
  JSON_API_MEDIA_TYPE,
  readValidatedPath,
  readValidatedRequestBody,
  toHttpError,
} from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../../services/readRequestContext.ts";
import { killSwitchesDocumentSchema } from "../../../../../../modules/killSwitches/schemas/killSwitchesDocumentSchema.ts";
import { killSwitchPathSchema } from "../../../../../../modules/killSwitches/schemas/killSwitchPathSchema.ts";
import { releaseKillSwitch } from "../../../../../../modules/killSwitches/services/releaseKillSwitch.ts";
import { releaseKillSwitchDocumentSchema } from "../../../../../../modules/killSwitches/schemas/releaseKillSwitchDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "releaseKillSwitch",
    tags: ["kill-switches"],
    summary: "Release a kill switch",
    description:
      "Lifts a kill switch with a reason: its `blocked` relationships are deleted from SpiceDB, also when the stopped person has left the organization meanwhile. Needs the permission that triggers it (`mcp_gateway/server#stop` or `mcp_gateway/gateway#stop`); a kill switch that is missing, of another tenant or on a target the caller may not stop is `404`. It is `releasing`, and still stops its target, until SpiceDB confirmed the deletion; then it is `released` and stays listed as a past kill switch. The answer comes once SpiceDB applied the deletion and its ZedToken is stored, so the next request is no longer refused by it; access still needs a grant. When SpiceDB cannot apply it now, the answer is `503` `relationships_not_applied`, the kill switch stays `releasing` and the gateway keeps applying the deletion; releasing it again queues the deletion again and keeps the first reason. A released kill switch is `409` `kill_switch_released`. Emits `mcp-gateway.kill_switch.released` once.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }],
    requestBody: {
      required: true,
      content: {
        "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ReleaseKillSwitchDocument" } },
      },
    },
    responses: {
      "200": {
        description: "Released and in effect",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/KillSwitchesDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
      "409": {
        description: "The kill switch is released already (`code`: `kill_switch_released`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "503": { $ref: "#/components/responses/RelationshipsNotApplied" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use_kill_switch",
    "x-fundus-events": ["mcp-gateway.kill_switch.released"],
  },
});

/** `POST /v1/kill-switches/{id}/release`: Release a kill switch. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("releaseKillSwitch"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: killSwitchesDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, killSwitchPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const document = await readValidatedRequestBody(event, {
      contentType: JSON_API_MEDIA_TYPE,
      schema: releaseKillSwitchDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await releaseKillSwitch(context.value, {
      killSwitchId: path.value.id,
      reason: document.value.meta.reason,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
