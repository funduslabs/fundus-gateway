import { describeOperation, readRequestFields } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { readLimitedBody } from "../../../../../http/readLimitedBody.ts";
import { receivePlatformEvent } from "../../../../../modules/lifecycle/index.ts";
import { readApplicationContext } from "../../../../../readApplicationContext.ts";

/** The largest platform event the gateway reads: events carry ids and a short summary. */
const BODY_LIMIT = 65_536;

defineRouteMeta({
  openAPI: {
    operationId: "receivePlatformEvent",
    tags: ["system"],
    summary: "Receive a platform event",
    description:
      "The platform delivers the events the gateway subscribes to (`products[].webhooks` of the platform's configuration) as Standard Webhooks: the `FundusEvent` as the body, `webhook-id` (the event id), `webhook-timestamp` and `webhook-signature`, signed with `platform.webhookSecret`. Called directly at the service address; the signature is the only credential. `user.deleted` erases the person (grants, kill switches, connections, pseudonym), `user.deactivated` revokes their connections, `license.expired` and the other `license.*` events pause or resume the tenant's background work, and `license.data_purge_due` purges the tenant's data once the platform confirms it is due. Only tenants that hold a license of the gateway are acted on; a delivery is handled once by its `webhook-id`, and every other event type is accepted and ignored.",
    servers: [
      {
        url: "http://{serviceHost}",
        description: "The internal service address.",
        variables: { serviceHost: { default: "mcp-gateway:3000" } },
      },
    ],
    parameters: [
      {
        name: "webhook-id",
        in: "header",
        required: true,
        schema: { type: "string" },
        description: "The event id.",
      },
      {
        name: "webhook-timestamp",
        in: "header",
        required: true,
        schema: { type: "string" },
        description: "Seconds since the epoch; at most five minutes from the gateway's clock.",
      },
      {
        name: "webhook-signature",
        in: "header",
        required: true,
        schema: { type: "string" },
        description:
          "`v1,<base64>`: HMAC-SHA256 of `<webhook-id>.<webhook-timestamp>.<body>` with the secret.",
      },
    ],
    requestBody: {
      required: true,
      content: { "application/json": { schema: { $ref: "#/components/schemas/PlatformEvent" } } },
    },
    responses: {
      "204": { description: "Handled, handled before (the same `webhook-id`) or ignored." },
      "400": {
        description:
          "A signed body that is not a platform event, or whose id is not `webhook-id` (`code`: `bad_request`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "401": {
        description:
          "Unsigned, signed with another secret or outside the five minutes, or no secret is configured (`code`: `unauthenticated`); nothing is handled.",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "413": {
        description: "The body exceeds 64 KiB (`code`: `request_too_large`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "415": {
        description: "The body is not `application/json` (`code`: `unsupported_media_type`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
    },
    security: [],
    "x-fundus-permission": "public",
    "x-fundus-protocol": "https://www.standardwebhooks.com/",
    "x-fundus-events": [
      "mcp_gateway.person_erased",
      "mcp_gateway.permission_revoked",
      "mcp_gateway.kill_switch_released",
      "mcp_gateway.connection_revoked",
      "mcp_gateway.reidentification_closed",
      "mcp_gateway.background_work_paused",
      "mcp_gateway.background_work_resumed",
      "mcp_gateway.tenant_data_purged",
    ],
  },
});

/** `POST /api/mcp-gateway/v1/webhooks/platform`: Receive a platform event. */
export default defineHandler({
  middleware: [describeOperation({ operationId: "receivePlatformEvent" })],
  handler: async (event) => {
    const body = await readLimitedBody(event.req, { contentType: "application/json", limit: BODY_LIMIT });
    const headers: Record<string, string> = {};
    for (const [name, value] of event.req.headers) headers[name.toLowerCase()] = value;
    await receivePlatformEvent(readApplicationContext(event), {
      headers,
      body: new TextDecoder().decode(body),
      trace: readRequestFields(event).trace,
    });
    return new Response(null, { status: 204 });
  },
});
