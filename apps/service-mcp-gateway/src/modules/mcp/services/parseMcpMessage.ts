import { attemptSync, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IMcpError } from "../../../interfaces/IMcpError.ts";
import type { IMcpMessage } from "../interfaces/IMcpMessage.ts";
import { invalidMessage } from "../errors/invalidMessage.ts";
import { mcpError } from "../../../errors/mcpError.ts";
import { mcpMessageSchema } from "../schemas/mcpMessageSchema.ts";

/**
 * Parses the body as exactly one JSON-RPC request or notification (MCP
 * 2026-07-28, Streamable HTTP): `400` `-32700` for anything that is not
 * JSON in UTF-8, `400` `-32600` for a batch, a response or a malformed
 * message.
 *
 * @param body - The raw request body.
 * @returns The message, with empty params when it has none, or the `-32700` or `-32600` error.
 */
export function parseMcpMessage(body: Uint8Array): IResult<IMcpMessage, IMcpError> {
  const parsedJson = attemptSync((): unknown =>
    JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)),
  );
  if (!parsedJson.isOk) {
    return err(
      mcpError({
        code: MCP_ERROR_CODES.parseError,
        reason: "parse_error",
        message: "The body is not JSON in UTF-8.",
      }),
    );
  }
  const value = parsedJson.value;
  if (Array.isArray(value)) {
    return err(invalidMessage("The body must be one JSON-RPC request or notification, not a batch."));
  }
  const parsed = mcpMessageSchema.safeParse(value);
  if (!parsed.success) {
    return err(
      invalidMessage(
        'The body must be one JSON-RPC request or notification: "jsonrpc": "2.0", a "method", a string or integer "id" for a request, and "params" as an object.',
      ),
    );
  }
  const { id, method, params } = parsed.data;
  return ok({ method, params: params ?? {}, ...(id === undefined ? {} : { id }) });
}
