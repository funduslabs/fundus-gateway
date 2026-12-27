import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IMcpError } from "../../../interfaces/IMcpError.ts";
import type { z } from "zod";
import { headerMismatch } from "../errors/headerMismatch.ts";
import type { IMcpHeaders } from "../interfaces/IMcpHeaders.ts";
import type { IMcpMessage } from "../interfaces/IMcpMessage.ts";
import { mcpError } from "../../../errors/mcpError.ts";
import { META_KEYS } from "../constants/META_KEYS.ts";
import { requestMetaSchema } from "../schemas/requestMetaSchema.ts";

/**
 * The `_meta` every request of MCP 2026-07-28 carries: without its
 * protocol version or the client's capabilities the request is malformed
 * (`400` `-32602`, as the protocol prescribes); a version that differs from
 * `MCP-Protocol-Version` is `400` `-32020`.
 *
 * @param headers - The protocol headers already read, with `MCP-Protocol-Version`.
 * @param message - The parsed request, whose `params._meta` is read.
 * @returns The request's `_meta`, or the `-32602` or `-32020` error.
 */
export function readRequestMeta(
  headers: IMcpHeaders,
  message: IMcpMessage,
): IResult<z.infer<typeof requestMetaSchema>, IMcpError> {
  const meta = requestMetaSchema.safeParse(message.params["_meta"]);
  if (!meta.success) {
    return err(
      mcpError({
        code: MCP_ERROR_CODES.invalidParams,
        reason: "invalid_params",
        message: `params._meta must hold "${META_KEYS.protocolVersion}" and "${META_KEYS.clientCapabilities}" as an object.`,
      }),
    );
  }
  if (meta.data[META_KEYS.protocolVersion] !== headers.protocolVersion) {
    return err(
      headerMismatch(
        "MCP-Protocol-Version",
        `MCP-Protocol-Version must repeat params._meta["${META_KEYS.protocolVersion}"].`,
      ),
    );
  }
  return ok(meta.data);
}
