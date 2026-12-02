import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../http/answerNotFound.ts";

// The OpenAPI components of the MCP endpoint (see `components.get.ts`):
// the JSON-RPC messages of MCP 2026-07-28 it reads and writes; zod twins
// in `src/modules/mcp/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of the MCP endpoint; always 404",
    $global: {
      components: {
        schemas: {
          JsonRpcId: {
            oneOf: [{ type: "string" }, { type: "integer" }],
            description: "The id of a JSON-RPC request; never null or fractional.",
          },
          McpMessage: {
            type: "object",
            description:
              "One JSON-RPC request (with `id`) or notification (without), never a batch or a response. A request's `params._meta` holds `io.modelcontextprotocol/protocolVersion` and `io.modelcontextprotocol/clientCapabilities`.",
            required: ["jsonrpc", "method"],
            additionalProperties: false,
            properties: {
              jsonrpc: { type: "string", const: "2.0" },
              id: { $ref: "#/components/schemas/JsonRpcId" },
              method: { type: "string", examples: ["server/discover"] },
              params: { type: "object" },
            },
          },
          JsonRpcError: {
            type: "object",
            required: ["code", "message"],
            additionalProperties: false,
            properties: {
              code: {
                type: "integer",
                description:
                  "A code of `mcpErrorCodes` (`@funduslabs/mcp-gateway-contracts`): the protocol's (`-32700`, `-32600` to `-32603`, `-32020` to `-32022`) or the gateway's (`-31001` to `-31007`, ADR 0002 §9 as amended by ADR 0015).",
              },
              message: { type: "string", description: "What happened and what the person can do next." },
              data: {
                type: "object",
                required: ["reason"],
                properties: {
                  reason: { type: "string", examples: ["header_mismatch"] },
                  url: { type: "string" },
                },
              },
            },
          },
          McpResponse: {
            description:
              'The JSON-RPC response to the request: a result with `resultType` and the gateway as `_meta["io.modelcontextprotocol/serverInfo"]`, or an error about the item or the call.',
            oneOf: [
              {
                type: "object",
                required: ["jsonrpc", "id", "result"],
                additionalProperties: false,
                properties: {
                  jsonrpc: { type: "string", const: "2.0" },
                  id: { $ref: "#/components/schemas/JsonRpcId" },
                  result: {
                    type: "object",
                    required: ["resultType"],
                    properties: { resultType: { type: "string", enum: ["complete", "input_required"] } },
                  },
                },
              },
              {
                type: "object",
                required: ["jsonrpc", "id", "error"],
                additionalProperties: false,
                properties: {
                  jsonrpc: { type: "string", const: "2.0" },
                  id: { $ref: "#/components/schemas/JsonRpcId" },
                  error: { $ref: "#/components/schemas/JsonRpcError" },
                },
              },
            ],
          },
          McpErrorResponse: {
            type: "object",
            description:
              "A refused request as a JSON-RPC error response; `id` is the request's once its body was read, `null` before.",
            required: ["jsonrpc", "id", "error"],
            additionalProperties: false,
            properties: {
              jsonrpc: { type: "string", const: "2.0" },
              id: { oneOf: [{ $ref: "#/components/schemas/JsonRpcId" }, { type: "null" }] },
              error: { $ref: "#/components/schemas/JsonRpcError" },
            },
          },
        },
      },
    },
  },
});

/** Answers like an unknown path: this route only carries the components above. */
export default defineHandler(answerNotFound);
