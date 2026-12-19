import { mcpErrorCodes } from "../constants/mcpErrorCodes.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { RequestError } from "@fundusstack/server";
import { attempt, err, type IResult } from "@fundusstack/core";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import { tenantOriginOf } from "../../../services/tenantOriginOf.ts";
import { connectionsPagePath } from "../../connections/constants/connectionConstants.ts";
import type { PersonalCredential } from "../../connections/interfaces/PersonalCredential.ts";
import { personalCredentialOf } from "../../connections/services/personalCredentialOf.ts";
import { credentialHeadersOf as serverCredentialHeadersOf } from "../../servers/services/credentialHeadersOf.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import type { ToolCallRequest } from "../interfaces/ToolCallRequest.ts";

/** Codes of a stored grant the key ring no longer decrypts: the person connects again. */
const UNREADABLE: readonly string[] = ["secret_decryption_failed", "encryption_key_unknown"];

/**
 * What the client is told to do about a credential the gateway could not
 * get, by the provider's code: wait for a vault or key management that is
 * down, or have an administrator fix the vault's policy, the gateway's
 * login or the server's configuration.
 */
function nextStepOf(cause: string): string {
  switch (cause) {
    case "secret_provider_unavailable":
      return "the vault holding it is unreachable; try again later, and ask an administrator to check the gateway's secret providers if it persists.";
    case "secret_forbidden":
      return "the vault refused the MCP gateway access to it; ask an administrator to check the vault's policy for the gateway and the server's credential configuration.";
    case "secret_provider_auth_failed":
      return "the MCP gateway could not log in to the vault holding it; ask an administrator to check the gateway's secret providers.";
    case "key_management_unavailable":
      return "the key management of the MCP gateway is unreachable; try again later, and ask an administrator to check keyManagement if it persists.";
    default:
      return "ask an administrator to check the server's credential configuration.";
  }
}

/** `-31004` for a server whose shared credential the gateway cannot provide, with the next step. */
function credentialUnavailable(exposedName: string, cause: string): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.connectionMissing,
    message: `The MCP gateway could not get the credential of the target system of ${exposedName} (${cause}); ${nextStepOf(cause)}`,
    data: { reason: "credential_unavailable" },
  };
}

/** Nothing to give back: a credential without a lease. */
const keep = async (): Promise<void> => {};

/**
 * `-31004` `connection_missing` for a call that needs the person's
 * connection to the target system: the
 * message and `data.url` lead to the console's "My connections" page for
 * the tool's server, absolute on the tenant origin when it is known. The
 * gateway itself cannot connect accounts without key management: then an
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
      message: `The tool ${call.exposedName} needs your connection to its target system, which the MCP gateway cannot store yet; ask an administrator to configure keyManagement.`,
      data: { reason: "connection_missing", cause },
    };
  }
  const url = `${tenantOriginOf(context.request.headers) ?? ""}${connectionsPagePath}?${new URLSearchParams({ server: call.tool.serverId }).toString()}`;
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
 * Step 2 of the call path: the
 * credential of the target system as upstream headers, never the client's. A server reached without a credential (`none`) gets none.
 * The secret reference of a `secret_reference` or `dynamic_secret` server
 * is resolved, or a dynamic secret issued, and the stored secret of a
 * `stored_secret` server decrypted, for this call only and sent as
 * configured; the caller releases it when the upstream call is over. A server without one, or whose reference does not resolve, is
 * `-31004` with `credential_unavailable`, naming only the provider's code
 * and the next step (`nextStepOf`). An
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
  | {
      readonly headers: Readonly<Record<string, string>>;
      readonly release: () => Promise<void>;
      readonly rejected?: () => Promise<IResult<void, RequestError>>;
    }
  | { readonly error: JsonRpcErrorObject }
> {
  const { tool } = call;
  if (tool.credentialMode === "none") return { headers: {}, release: keep };
  if (tool.credentialMode === "oauth_per_person") {
    let credential: PersonalCredential & { readonly rejected?: () => Promise<IResult<void, RequestError>> };
    // The OAuth connections client still throws (FUN-261).
    const attempted = await attempt(() =>
      personalCredentialOf(context, {
        tenantId: context.caller.tenantId,
        principalId: context.caller.principal.id,
        server: { id: tool.serverId, url: tool.serverUrl, configuredAt: tool.credentialUpdatedAt },
        transact: (work) => withTenantTransaction(context, work),
      }),
    );
    const personal = attempted.isOk ? attempted.value : err(requestErrorOf(attempted.error));
    if (personal.isOk) {
      credential = personal.value;
    } else {
      // Never past the audit: a grant the key ring cannot read wants a new connection, anything else is a failure.
      const reason = personal.error.code === "internal" ? "connection_failed" : personal.error.code;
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
    return { ...credential, release: keep };
  }
  if (tool.credential === undefined)
    return { error: credentialUnavailable(call.exposedName, "not_configured") };
  const headers = await serverCredentialHeadersOf(context, {
    tenantId: context.caller.tenantId,
    server: { id: tool.serverId, url: tool.serverUrl },
    mode: tool.credentialMode,
    credential: tool.credential,
    signal: context.request.signal,
  });
  if (headers.isOk) return headers.value;
  const reason = String(headers.error.log?.["reason"] ?? headers.error.code);
  context.logger.warn("tool call credential unavailable", { toolId: tool.toolId, reason });
  return { error: credentialUnavailable(call.exposedName, reason) };
}
