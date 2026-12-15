import { mcpErrorCodes } from "@fundusstack/mcp-gateway-contracts";
import type { z } from "zod";
import { headerMismatch } from "../headerMismatch.ts";
import type { McpHeaders } from "../interfaces/McpHeaders.ts";
import type { McpMessage } from "../interfaces/McpMessage.ts";
import { mcpError } from "../mcpError.ts";
import { metaKeys } from "../mcpConstants.ts";
import { requestMetaSchema } from "../schemas/requestMetaSchema.ts";

/**
 * The `_meta` every request of MCP 2026-07-28 carries: without its
 * protocol version or the client's capabilities the request is malformed
 * (`400` `-32602`, as the protocol prescribes); a version that differs from
 * `MCP-Protocol-Version` is `400` `-32020`.
 */
export function readRequestMeta(headers: McpHeaders, message: McpMessage): z.infer<typeof requestMetaSchema> {
  const meta = requestMetaSchema.safeParse(message.params["_meta"]);
  if (!meta.success) {
    throw mcpError({
      status: 400,
      code: mcpErrorCodes.invalidParams,
      reason: "invalid_params",
      message: `params._meta must hold "${metaKeys.protocolVersion}" and "${metaKeys.clientCapabilities}" as an object.`,
    });
  }
  if (meta.data[metaKeys.protocolVersion] !== headers.protocolVersion) {
    throw headerMismatch(
      "MCP-Protocol-Version",
      `MCP-Protocol-Version must repeat params._meta["${metaKeys.protocolVersion}"].`,
    );
  }
  return meta.data;
}
