import { readValidatedPath, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../services/authenticatedOperation.ts";
import { readRequestContext } from "../../../../../../services/readRequestContext.ts";
import { completeConnectionAuthorization } from "../../../../../../modules/connections/services/completeConnectionAuthorization.ts";
import { connectionCallbackPathSchema } from "../../../../../../modules/connections/schemas/connectionCallbackPathSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "completeConnectionAuthorization",
    tags: ["connections"],
    summary: "Complete connecting your account to a target system",
    description:
      "The callback (redirect URI) of an authorization started with `createConnectionAuthorization`, one per server, reached by the person's browser through the platform with their session. The `state` must have been issued to the caller for this server and is used once; the code is exchanged with PKCE and the tokens are stored encrypted as the caller's connection to the server, replacing an earlier one, with `gateway.connection.created` naming the person by pseudonym. When the caller registered the server and it waits for their connection (`connect_account`), its tools are discovered with the new token and it waits for approval, with `gateway.server.updated`; when the server does not list its tools, the connection stays, the server keeps waiting and `discovery=<code>` names the upstream client's code (`upstream_rpc_error`, `upstream_unreachable`, `credential_rejected`, …). Answers `303` to the console's \"My connections\" page: `connected=<serverId>` (with `&discovery=<code>` after a failed discovery), or `server=<serverId>&error=<code>` with a code of the gateway (`connections_unavailable`) or of the OAuth client (`oauth_state_invalid`, `oauth_callback_invalid`, `oauth_authorization_denied`, `oauth_grant_invalid`, `oauth_target_unavailable`, …), never what the target said. A caller without `gateway.use` or `gateway.connect_accounts` (only people hold it) is `403`. A server that is missing, of another tenant or not `oauth_per_person` is `404`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "serverId",
        in: "path",
        required: true,
        description: "The server whose target system redirected back.",
        schema: { $ref: "#/components/schemas/Id" },
      },
      { name: "state", in: "query", required: false, schema: { type: "string" } },
      { name: "code", in: "query", required: false, schema: { type: "string" } },
      { name: "iss", in: "query", required: false, schema: { type: "string" } },
      { name: "error", in: "query", required: false, schema: { type: "string" } },
    ],
    responses: {
      "303": {
        description:
          'To the console\'s "My connections" page (`/gateway/connections`) with the outcome in the query.',
        headers: {
          Location: {
            description:
              "`/gateway/connections?connected=<serverId>`, `…?connected=<serverId>&discovery=<code>` or `…?server=<serverId>&error=<code>`.",
            schema: { type: "string" },
          },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": {
        description:
          "The caller lacks `gateway.use` or `gateway.connect_accounts` (`code`: `permission_missing`), or the organization is a demo, where nobody connects an own account (`feature_off_in_demo`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "404": { $ref: "#/components/responses/NotFound" },
      "503": {
        description:
          "The platform does not say whether the organization is a demo (`code`: `demo_mode_unknown`), so nothing was called or stored; try again, after `Retry-After` when it is there.",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "gateway.connect_accounts",
    "x-fundus-protocol": "https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/",
    "x-fundus-events": ["gateway.connection.created", "gateway.server.updated"],
  },
});

/** `GET /v1/connection-authorizations/callback/{serverId}`: Complete connecting your account to a target system. */
export default defineHandler({
  middleware: [...authenticatedOperation("completeConnectionAuthorization")],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, connectionCallbackPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const parameters: Record<string, string | string[]> = {};
    for (const name of new Set(event.url.searchParams.keys())) {
      const values = event.url.searchParams.getAll(name);
      parameters[name] = values.length === 1 ? (values[0] ?? "") : values;
    }
    const location = await completeConnectionAuthorization(context.value, {
      serverId: path.value.serverId,
      parameters,
    });
    if (!location.isOk) throw toHttpError(location.error);
    return new Response(null, {
      status: 303,
      headers: { location: location.value, "cache-control": "no-store", "referrer-policy": "no-referrer" },
    });
  },
});
