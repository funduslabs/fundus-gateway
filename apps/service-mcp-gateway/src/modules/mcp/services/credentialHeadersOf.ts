import { isFundusError } from "@funduslabs/core";
import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { tenantOriginOf } from "../../../shared/http/tenantOriginOf.ts";
import { connectionsPagePath, personalCredentialOf } from "../../connections/index.ts";
import { serverCredentialHeadersOf } from "../../servers/index.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import type { ToolCallRequest } from "../interfaces/ToolCallRequest.ts";

/** Codes of a stored grant the key ring no longer decrypts: the person connects again. */
const UNREADABLE: readonly string[] = ["secret_decryption_failed", "encryption_key_unknown"];

/** `-31004` for a server whose shared credential the gateway cannot provide: an administrator has to fix it. */
function credentialUnavailable(exposedName: string, cause: string): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.connectionMissing,
    message: `The MCP gateway could not get the credential of the target system of ${exposedName} (${cause}); ask an administrator to check the server's credential configuration.`,
    data: { reason: "credential_unavailable" },
  };
}

/**
 * `-31004` `connection_missing` for a call that needs the person's
 * connection to the target system (ADR 0002 §6.5, §9, ADR 0025 §7): the
 * message and `data.url` lead to the console's "My connections" page for
 * the tool's server, absolute on the tenant origin when it is known. The
 * gateway itself cannot connect accounts without a key ring: then an
 * administrator has to act.
 */
export function connectionMissing(
  context: McpRequestContext,
  call: ToolCallRequest,
  cause: string,
): JsonRpcErrorObject {
  if (cause === "connections_unavailable") {
    return {
      code: mcpErrorCodes.connectionMissing,
      message: `The tool ${call.exposedName} needs your connection to its target system, which the MCP gateway cannot store yet; ask an administrator to configure connections.`,
      data: { reason: "connection_missing", cause },
    };
  }
  const url = `${tenantOriginOf(context.config, context.request.headers) ?? ""}${connectionsPagePath}?${new URLSearchParams({ server: call.tool.serverId }).toString()}`;
  return {
    code: mcpErrorCodes.connectionMissing,
    message:
      cause === "connection_rejected"
        ? `The target system of ${call.exposedName} did not accept your connection; connect your account again at ${url} and retry.`
        : `The tool ${call.exposedName} needs your connection to its target system; connect your account at ${url} and retry.`,
    data: { reason: "connection_missing", cause, url },
  };
}

/**
 * Step 2 of the call path (ADR 0017 §2, ADR 0019 §8, ADR 0025 §6): the
 * credential of the target system as upstream headers, never the client's
 * (ADR 0002 §6.3). A server reached without a credential (`none`) gets none.
 * The secret reference of a `secret_reference` or `dynamic_secret` server
 * is resolved for this call only and sent as configured; a server without
 * one, or whose reference does not resolve, is `-31004` with
 * `credential_unavailable`, naming only the provider's code. An
 * `oauth_per_person` server gets the caller's access token, renewed when
 * it expires; without a usable connection the call is `-31004`
 * `connection_missing` with the link to connect, and a target whose
 * authorization server does not renew it now `-31005`. `rejected` marks a
 * personal token the target refused, so the next call renews it.
 */
export async function credentialHeadersOf(
  context: McpRequestContext,
  call: ToolCallRequest,
): Promise<
  | { readonly headers: Readonly<Record<string, string>>; readonly rejected?: () => Promise<void> }
  | { readonly error: JsonRpcErrorObject }
> {
  const { tool } = call;
  if (tool.credentialMode === "none") return { headers: {} };
  if (tool.credentialMode === "oauth_per_person") {
    let credential: Awaited<ReturnType<typeof personalCredentialOf>>;
    try {
      credential = await personalCredentialOf(context, {
        tenantId: context.caller.tenantId,
        principalId: context.caller.principal.id,
        server: { id: tool.serverId, url: tool.serverUrl, configuredAt: tool.credentialUpdatedAt },
        transact: (work) => withTenantTransaction(context, work),
      });
    } catch (error) {
      // Never past the audit: a grant the key ring cannot read wants a new connection, anything else is a failure.
      const reason = isFundusError(error) ? error.code : "connection_failed";
      context.logger.warn("tool call connection unusable", { toolId: tool.toolId, reason });
      credential = UNREADABLE.includes(reason)
        ? { missing: "connection_unreadable" }
        : { unavailable: reason };
    }
    if ("missing" in credential) return { error: connectionMissing(context, call, credential.missing) };
    if ("unavailable" in credential) {
      return {
        error: {
          code: mcpErrorCodes.upstreamUnavailable,
          message: `The authorization server of the target system of ${call.exposedName} did not renew your access (${credential.unavailable}); try again later.`,
          data: { reason: "connection_unavailable", cause: credential.unavailable },
        },
      };
    }
    return credential;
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
