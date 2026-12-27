import { readValidatedPath, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { z } from "zod";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { jsonRpcErrors } from "../../../../../services/jsonRpcErrors.ts";
import { rememberJsonRpcId } from "../../../../../services/rememberJsonRpcId.ts";
import { tenantOrigin } from "../../../../../services/tenantOrigin.ts";
import { readLimitedBody } from "../../../../../services/readLimitedBody.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { writeMcpReply } from "../../../../../services/writeMcpReply.ts";
import { answerMcpMessage } from "../../../../../modules/mcp/services/answerMcpMessage.ts";
import { mcpResponseSchema } from "../../../../../modules/mcp/schemas/mcpResponseSchema.ts";
import { negotiateMcpResponse } from "../../../../../modules/mcp/services/negotiateMcpResponse.ts";
import { parseMcpMessage } from "../../../../../modules/mcp/services/parseMcpMessage.ts";
import { readMcpHeaders } from "../../../../../modules/mcp/services/readMcpHeaders.ts";

defineRouteMeta({
  openAPI: {
    operationId: "callMcp",
    tags: ["mcp"],
    summary: "Send an MCP message to a virtual server",
    description:
      "The MCP endpoint of a virtual server: MCP 2026-07-28 over Streamable HTTP, the one exception to JSON:API. The body is one JSON-RPC request or notification; `MCP-Protocol-Version` (only `2026-07-28`) is required, `Mcp-Method` must repeat `method` and `Mcp-Name` the item of `tools/call`, `prompts/get` and `resources/read`. Every request needs `mcp-gateway.use` and must not be stopped by a kill switch (`gateway#admitted`); per-item permissions are checked inside the request. Errors are JSON-RPC errors, not JSON:API documents: refusals before the method runs with the status below, refusals about the item or the call as a `200` JSON-RPC error. `server/discover`, `tools/list` (the approved, pinned tool definitions) and `tools/call` are served; every other method answers `404` `-32601` until it is built. `tools/call` forwards the call to the tool's upstream server once the tool is available, its `Mcp-Param-*` headers and arguments match the pinned input schema, and answers on an event stream that begins at once, carries keep-alive comments and relayed progress, and ends with the response; closing it cancels the upstream call. A virtual server of another tenant is `404` like an unknown one. A page of the console may call a tool with the person's session, under the same checks: the platform refuses a request with a session cookie whose `Origin` is missing or not the tenant origin (`403` as a JSON:API document) before it reaches the gateway, and the audit log shows the call with the client `Console`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "id",
        in: "path",
        required: true,
        description: "The virtual server, by its URL name (`slug`), which the client's MCP URL carries.",
        schema: { type: "string", pattern: "^[a-z][a-z0-9-]{0,62}$" },
      },
      {
        name: "MCP-Protocol-Version",
        in: "header",
        required: true,
        schema: { type: "string", const: "2026-07-28" },
      },
      {
        name: "Mcp-Method",
        in: "header",
        description: "Repeats `method`; required on requests.",
        schema: { type: "string" },
      },
      {
        name: "Mcp-Name",
        in: "header",
        description:
          "Repeats `params.name` or `params.uri` of `tools/call`, `prompts/get` and `resources/read`; `=?base64?…?=` for values that are not plain ASCII.",
        schema: { type: "string" },
      },
      {
        name: "Accept",
        in: "header",
        required: true,
        description: "Lists `application/json` and `text/event-stream`.",
        schema: { type: "string", examples: ["application/json, text/event-stream"] },
      },
      {
        name: "Origin",
        in: "header",
        description: "When sent, the tenant origin.",
        schema: { type: "string" },
      },
    ],
    requestBody: {
      required: true,
      content: { "application/json": { schema: { $ref: "#/components/schemas/McpMessage" } } },
    },
    responses: {
      "200": {
        description:
          "The JSON-RPC response to a request, its result or a JSON-RPC error about the item or the call; as JSON, or as an event stream when the client weights `text/event-stream` higher. A forwarded `tools/call` is always an event stream: keep-alive comments and `notifications/progress` before the response, which is a tool result, the upstream server's JSON-RPC error (`data.reason` `upstream_error`) or the gateway's (`-31005`, `-31006`, `-31007`, `-31002` for a tool changed during the call).",
        content: {
          "application/json": { schema: { $ref: "#/components/schemas/McpResponse" } },
          "text/event-stream": {
            schema: { type: "string", description: "Server-sent events whose `data` are JSON-RPC messages." },
          },
        },
      },
      "202": { description: "A notification, accepted; no body." },
      "400": {
        description:
          "Not JSON (`-32700`), not one JSON-RPC request or notification (`-32600`), a protocol header missing or not matching the body (`-32020`), an unsupported protocol version (`-32022`, `data.supported`), or a request without the `_meta` MCP requires (`-32602`).",
        content: { "application/json": { schema: { $ref: "#/components/schemas/McpErrorResponse" } } },
      },
      "401": {
        description:
          "No valid product JWT (`data.reason`: `unauthenticated`). Callers at the tenant origin get the platform's 401 with the OAuth challenge before the request reaches the gateway.",
        headers: { "WWW-Authenticate": { schema: { type: "string", examples: ["Bearer"] } } },
        content: { "application/json": { schema: { $ref: "#/components/schemas/McpErrorResponse" } } },
      },
      "403": {
        description:
          "An `Origin` other than the tenant origin (`-32600`, `data.reason`: `origin_forbidden`); a notification of a person who is not admitted (`-31001` or `-31003`). With a session cookie the platform refuses an `Origin` that is missing or another one before the request reaches the gateway, with its JSON:API error `forbidden` instead.",
        content: { "application/json": { schema: { $ref: "#/components/schemas/McpErrorResponse" } } },
      },
      "404": {
        description:
          "An unknown virtual server, or one of another tenant (`-32600`, `data.reason`: `not_found`); a method the gateway does not serve (`-32601`).",
        content: { "application/json": { schema: { $ref: "#/components/schemas/McpErrorResponse" } } },
      },
      "406": {
        description:
          "`Accept` does not list both `application/json` and `text/event-stream`, as MCP requires (`-32600`, `data.reason`: `not_acceptable`).",
        content: { "application/json": { schema: { $ref: "#/components/schemas/McpErrorResponse" } } },
      },
      "413": {
        description:
          "A request body above `mcp.requestBodyLimit` (`-32600`, `data.reason`: `request_too_large`).",
        content: { "application/json": { schema: { $ref: "#/components/schemas/McpErrorResponse" } } },
      },
      "415": {
        description:
          "A request body of another media type than `application/json` (`data.reason`: `unsupported_media_type`).",
        content: { "application/json": { schema: { $ref: "#/components/schemas/McpErrorResponse" } } },
      },
    },
    security: [{ bearerToken: [] }, { oauth: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use",
    "x-fundus-protocol": "https://modelcontextprotocol.io/specification",
    "x-fundus-events": [],
  },
});

/** Path parameter of the endpoint; an unknown or malformed slug is a `404` of the virtual server. */
const pathSchema = z.object({ id: z.string() });

/** `POST /api/mcp-gateway/v1/mcp/{id}`: Send an MCP message to a virtual server. */
export default defineHandler({
  middleware: [
    jsonRpcErrors(),
    ...authenticatedOperation("callMcp"),
    tenantOrigin(),
    operationResponses({
      "200": { contentType: "application/json", schema: mcpResponseSchema },
      "202": {},
    }),
  ],
  handler: async (event) => {
    const read = readRequestContext(event);
    if (!read.isOk) throw toHttpError(read.error);
    const context = read.value;
    const { headers } = event.req;
    const format = negotiateMcpResponse(headers.get("accept"));
    if (!format.isOk) throw toHttpError(format.error);
    const body = await readLimitedBody(event.req, {
      contentType: "application/json",
      limit: context.config.mcp.requestBodyLimit,
    });
    if (!body.isOk) throw toHttpError(body.error);
    const message = parseMcpMessage(body.value);
    if (!message.isOk) throw toHttpError(message.error);
    rememberJsonRpcId(event, message.value.id);
    const mcpHeaders = readMcpHeaders(headers, message.value);
    if (!mcpHeaders.isOk) throw toHttpError(mcpHeaders.error);
    const path = await readValidatedPath(event, pathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const reply = await answerMcpMessage(context, {
      slug: path.value.id,
      headers: mcpHeaders.value,
      message: message.value,
      requestBytes: body.value.byteLength,
    });
    if (!reply.isOk) throw toHttpError(reply.error);
    return writeMcpReply(reply.value, format.value, {
      signal: event.req.signal,
      heartbeatMs: context.config.mcp.streamHeartbeat,
      logger: context.logger,
    });
  },
});
