import { describeOperation, readRequestFields, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { readLimitedBody } from "../../../../../services/readLimitedBody.ts";
import { receivePlatformEvent } from "../../../../../modules/lifecycle/services/receivePlatformEvent.ts";
import { readApplicationContext } from "../../../../../services/readApplicationContext.ts";

/** The largest platform event the gateway reads: events carry ids and a short summary. */
const BODY_LIMIT = 65_536;

defineRouteMeta({
  openAPI: {
    operationId: "receivePlatformEvent",
    tags: ["system"],
    summary: "Receive a platform event",
    description:
      "The platform delivers the events the gateway subscribes to (`platform.user.*`, `platform.tenant.updated`, `platform.tenant.purge_due`, `platform.product.*`, `platform.secret.updated`, `platform.secret.deleted`, `platform.secret_binding.deleted` and `platform.secret_source.updated`) as Standard Webhooks: the event in the plain envelope as the body, `webhook-id` (the event id), `webhook-timestamp` and `webhook-signature`, signed with `platform.webhookSecret`. Called directly at the service address; the signature is the only credential. `platform.user.deleted` erases the person (grants, kill switches, connections, pseudonym), `platform.user.deactivated` revokes their connections, `platform.tenant.updated` and `platform.product.enabled` and `.disabled` of the gateway pause the tenant's definition checks while the tenant is not `active` or the gateway is disabled for it and resume them afterwards, `platform.product.enabled` of the gateway also provisions the tenant's gateway unless it exists (as `POST /v1/gateway` does, with the gateway as the actor), and `platform.tenant.purge_due` and `platform.product.purge_due` of the gateway delete the tenant's data and confirm it to the platform. The events about secrets, and those after which the tenant's secrets may no longer be used, drop the values every replica keeps in memory. A delivery is handled once by its `webhook-id`, and every other event type is accepted and ignored.",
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
      "503": {
        description:
          "An event about secrets could not be passed on to the other replicas (`code`: `unavailable`); the platform delivers it again.",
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
      "mcp-gateway.person.erased",
      "mcp-gateway.permission.revoked",
      "mcp-gateway.kill_switch.released",
      "mcp-gateway.connection.revoked",
      "mcp-gateway.reidentification.closed",
      "mcp-gateway.tenant_data.purged",
      "mcp-gateway.gateway.provisioned",
    ],
  },
});

/** `POST /api/mcp-gateway/v1/webhooks/platform`: Receive a platform event. */
export default defineHandler({
  middleware: [describeOperation({ operationId: "receivePlatformEvent" })],
  handler: async (event) => {
    const body = await readLimitedBody(event.req, { contentType: "application/json", limit: BODY_LIMIT });
    if (!body.isOk) throw toHttpError(body.error);
    const headers: Record<string, string> = {};
    for (const [name, value] of event.req.headers) headers[name.toLowerCase()] = value;
    const fields = readRequestFields(event);
    if (!fields.isOk) throw toHttpError(fields.error);
    const received = await receivePlatformEvent(readApplicationContext(event), {
      headers,
      body: new TextDecoder().decode(body.value),
      trace: fields.value.trace,
    });
    if (!received.isOk) throw toHttpError(received.error);
    return new Response(null, { status: 204 });
  },
});
