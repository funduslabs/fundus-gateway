import { isFundusError } from "@funduslabs/core";
import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import { serverCredentialHeadersOf } from "../../servers/index.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import type { ToolCallRequest } from "../interfaces/ToolCallRequest.ts";

/** `-31004` for a server whose shared credential the gateway cannot provide: an administrator has to fix it. */
function credentialUnavailable(exposedName: string, cause: string): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.connectionMissing,
    message: `The MCP gateway could not get the credential of the target system of ${exposedName} (${cause}); ask an administrator to check the server's credential configuration.`,
    data: { reason: "credential_unavailable" },
  };
}

/**
 * Step 2 of the call path (ADR 0017 §2, ADR 0019 §8): the credential of the
 * target system as upstream headers, never the client's (ADR 0002 §6.3). A
 * server reached without a credential (`none`) gets none. The secret
 * reference of a `secret_reference` or `dynamic_secret` server is resolved
 * for this call only and sent as configured; a server without one, or
 * whose reference does not resolve, is `-31004` with `credential_unavailable`,
 * naming only the provider's code. Until OAuth per person (FUN-82) lands, an
 * `oauth_per_person` server cannot be called: `-31004` `connection_missing`.
 */
export async function credentialHeadersOf(
  context: McpRequestContext,
  call: ToolCallRequest,
): Promise<{ readonly headers: Readonly<Record<string, string>> } | { readonly error: JsonRpcErrorObject }> {
  const { tool } = call;
  if (tool.credentialMode === "none") return { headers: {} };
  if (tool.credentialMode === "oauth_per_person") {
    return {
      error: {
        code: mcpErrorCodes.connectionMissing,
        message: `The tool ${call.exposedName} needs a connection to its target system, which the MCP gateway cannot provide yet; ask an administrator.`,
        data: { reason: "connection_missing" },
      },
    };
  }
  if (tool.credential === undefined)
    return { error: credentialUnavailable(call.exposedName, "not_configured") };
  try {
    const headers = await serverCredentialHeadersOf(context, {
      tenantId: context.caller.tenantId,
      credential: tool.credential,
      signal: context.request.signal,
    });
    return { headers };
  } catch (error) {
    const reason = isFundusError(error)
      ? String(error.details?.["reason"] ?? error.code)
      : "secret_provider_failed";
    context.logger.warn("tool call credential unavailable", { toolId: tool.toolId, reason });
    return { error: credentialUnavailable(call.exposedName, reason) };
  }
}
