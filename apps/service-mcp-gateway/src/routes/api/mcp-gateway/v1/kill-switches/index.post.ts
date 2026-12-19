import { jsonApiMediaType, readValidatedRequestBody, toHttpError } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../http/middlewares/authenticatedOperation.ts";
import { idempotency } from "../../../../../http/middlewares/idempotency.ts";
import { operationResponses } from "../../../../../http/middlewares/operationResponses.ts";
import { readRequestContext } from "../../../../../http/readRequestContext.ts";
import { killSwitchesCreateDocumentSchema } from "../../../../../modules/killSwitches/schemas/killSwitchesCreateDocumentSchema.ts";
import { killSwitchesDocumentSchema } from "../../../../../modules/killSwitches/schemas/killSwitchesDocumentSchema.ts";
import { createKillSwitch } from "../../../../../modules/killSwitches/services/createKillSwitch.ts";

defineRouteMeta({
  openAPI: {
    operationId: "createKillSwitch",
    tags: ["kill-switches"],
    summary: "Trigger a kill switch",
    description:
      "Stops a server, a tool or a person (a user or a service account) at once, with a reason: the `blocked` relationships in SpiceDB, shown as a resource. A stopped server or tool is refused to everyone, whatever they were granted and also in observe mode; a stopped person can make no request through the gateway. The scope names the target: `relationships.server` for `server`, `relationships.tool` for `tool`, `attributes.person` for `person`. Needs `mcp_gateway/server#stop` on the server or the tool's server, `mcp_gateway/gateway#stop` for a person (`mcp-gateway.use_kill_switch`); a target that is missing, of another tenant or not stoppable is `404`. A person must belong to the organization (`422` `subject_not_found`), and their tenant's gateway must be provisioned (`409` `gateway_not_provisioned`). One kill switch stops a target at a time (`409` `kill_switch_exists`). The answer comes once SpiceDB has applied the relationships and their ZedToken is stored, so the next request is refused on every instance of the gateway; when SpiceDB cannot apply them now, the kill switch is stored and applied later, the answer is `503` `relationships_not_applied`, and a stopped server or tool is already refused meanwhile. The reason is kept with the kill switch and is never part of an event, an MCP refusal or the audit log.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/IdempotencyKey" }],
    requestBody: {
      required: true,
      content: {
        "application/vnd.api+json": { schema: { $ref: "#/components/schemas/KillSwitchesCreateDocument" } },
      },
    },
    responses: {
      "201": {
        description: "Triggered and in effect",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/KillSwitchesDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
      "409": {
        description:
          "A kill switch stops the target already, or its release is not confirmed yet (`code`: `kill_switch_exists`), or the tenant's gateway is not provisioned (`code`: `gateway_not_provisioned`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "422": {
        description:
          "The user or service account is no member of the organization (`code`: `subject_not_found`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "503": { $ref: "#/components/responses/RelationshipsNotApplied" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use_kill_switch",
    "x-fundus-events": ["mcp-gateway.kill_switch.triggered"],
  },
});

/** `POST /v1/kill-switches`: Trigger a kill switch. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("createKillSwitch"),
    idempotency(),
    operationResponses({
      "201": { contentType: jsonApiMediaType, schema: killSwitchesDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const document = await readValidatedRequestBody(event, {
      contentType: jsonApiMediaType,
      schema: killSwitchesCreateDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await createKillSwitch(context.value, document.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
