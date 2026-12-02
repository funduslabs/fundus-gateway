import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import type { McpMessage } from "../interfaces/McpMessage.ts";
import { invalidMessage } from "../invalidMessage.ts";
import { mcpError } from "../mcpError.ts";
import { mcpMessageSchema } from "../schemas/mcpMessageSchema.ts";

/**
 * Parses the body as exactly one JSON-RPC request or notification (MCP
 * 2026-07-28, Streamable HTTP): `400` `-32700` for anything that is not
 * JSON, `400` `-32600` for a batch, a response or a malformed message.
 */
export function parseMcpMessage(body: string): McpMessage {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    throw mcpError({
      status: 400,
      code: mcpErrorCodes.parseError,
      reason: "parse_error",
      message: "The body is not JSON.",
    });
  }
  if (Array.isArray(value)) {
    throw invalidMessage("The body must be one JSON-RPC request or notification, not a batch.");
  }
  const parsed = mcpMessageSchema.safeParse(value);
  if (!parsed.success) {
    throw invalidMessage(
      'The body must be one JSON-RPC request or notification: "jsonrpc": "2.0", a "method", a string or number "id" for a request, and "params" as an object.',
    );
  }
  const { id, method, params } = parsed.data;
  return { method, params: params ?? {}, ...(id === undefined ? {} : { id }) };
}
