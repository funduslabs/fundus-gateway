import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestError } from "@fundusstack/server";
import { attempt, err, type IResult } from "@fundusstack/core";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import type { IPersonalCredential } from "../../../interfaces/IPersonalCredential.ts";
import { personalCredentialOf } from "../../../services/personalCredentialOf.ts";
import { credentialHeadersOf as serverCredentialHeadersOf } from "../../../services/credentialHeadersOf.ts";
import type { IToolCredential } from "../interfaces/IToolCredential.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IToolCallRequest } from "../interfaces/IToolCallRequest.ts";
import { connectionMissing } from "./connectionMissing.ts";

/** Codes of a stored grant the key ring no longer decrypts: the person connects again. */
const UNREADABLE: readonly string[] = ["secret_decryption_failed", "encryption_key_unknown"];

/**
 * What the client is told to do about a credential the gateway could not
 * get, by the provider's code: wait for a secret provider or key management
 * that is down, or have an administrator fix the secret provider, its
 * acceptance of the gateway or the server's configuration.
 */
function nextStepOf(cause: string): string {
  switch (cause) {
    case "secret_provider_unavailable":
      return "the secret provider holding it is unreachable; try again later, and ask an administrator to check the gateway's secret provider if it persists.";
    case "secret_provider_missing":
      return "the MCP gateway has no secret provider; ask an administrator to store the credential in the gateway or to configure a secret provider.";
    case "secret_provider_rejected":
      return "the secret provider refused the MCP gateway access to it; ask an administrator to check what the provider gives the gateway and the server's credential configuration.";
    case "secret_provider_auth_failed":
      return "the secret provider did not accept the MCP gateway's credential; ask an administrator to check the gateway's secret provider.";
    case "key_management_unavailable":
      return "the key management of the MCP gateway is unreachable; try again later, and ask an administrator to check keyManagement if it persists.";
    default:
      return "ask an administrator to check the server's credential configuration.";
  }
}

/** `-31004` for a server whose shared credential the gateway cannot provide, with the next step. */
function credentialUnavailable(exposedName: string, cause: string): IJsonRpcErrorObject {
  return {
    code: MCP_ERROR_CODES.connectionMissing,
    message: `The MCP gateway could not get the credential of the target system of ${exposedName} (${cause}); ${nextStepOf(cause)}`,
    data: { reason: "credential_unavailable" },
  };
}

/**
 * Step 2 of the call path: the
 * credential of the target system as upstream headers, never the client's. A server reached without a credential (`none`) gets none.
 * The secret reference of a `secret_reference` server is resolved, and
 * the stored secret of a `stored_secret` server decrypted, for this call
 * only and sent as configured. A server without one, or whose reference does not resolve, is
 * `-31004` with `credential_unavailable`, naming only the provider's code
 * and the next step (`nextStepOf`). An
 * `oauth_per_person` server gets the caller's access token, renewed when
 * it expires; without a usable connection the call is `-31004`
 * `connection_missing` with the link to connect, and a target whose
 * authorization server does not renew it now `-31005`. `rejected` marks a
 * personal token the target refused, so the next call renews it.
 *
 * @param context - The MCP request's context with the caller and tenant.
 * @param call - The call with the tool and its server's credential mode and configured credential.
 * @returns The upstream headers, or the JSON-RPC error that refuses the call.
 */
export async function credentialHeadersOf(
  context: IMcpRequestContext,
  call: IToolCallRequest,
): Promise<IToolCredential | { readonly error: IJsonRpcErrorObject }> {
  const { tool } = call;
  if (tool.credentialMode === "none") return { headers: {} };
  if (tool.credentialMode === "oauth_per_person") return personalCredentialHeadersOf(context, call);
  return sharedCredentialHeadersOf(context, call);
}

/**
 * The caller's access token for an `oauth_per_person` server, or the refusal without a usable connection.
 *
 * @param context - The MCP request's context with the caller and tenant.
 * @param call - The call with the tool and its server.
 * @returns The upstream headers with `rejected`, or the JSON-RPC error that refuses the call.
 */
async function personalCredentialHeadersOf(
  context: IMcpRequestContext,
  call: IToolCallRequest,
): Promise<IToolCredential | { readonly error: IJsonRpcErrorObject }> {
  const credential = await callerCredentialOf(context, call);
  if ("missing" in credential) return { error: connectionMissing(context, call, credential.missing) };
  if ("unavailable" in credential) {
    return {
      error: {
        code: MCP_ERROR_CODES.upstreamUnavailable,
        message: `The authorization server of the target system of ${call.exposedName} did not renew your access (${credential.unavailable}); try again later.`,
        data: { reason: "connection_unavailable", cause: credential.unavailable },
      },
    };
  }
  return credential;
}

/**
 * The caller's personal credential for the tool's server; a failure to get it is logged and told as a missing or
 * unavailable connection.
 *
 * @param context - The MCP request's context with the caller and tenant.
 * @param call - The call with the tool and its server.
 * @returns The personal credential, a missing connection or an unavailable one.
 */
async function callerCredentialOf(
  context: IMcpRequestContext,
  call: IToolCallRequest,
): Promise<IPersonalCredential & { readonly rejected?: () => Promise<IResult<void, IRequestError>> }> {
  const { tool } = call;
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
  if (personal.isOk) return personal.value;
  // Never past the audit: a grant the key ring cannot read wants a new connection, anything else is a failure.
  const reason = personal.error.code === "internal" ? "connection_failed" : personal.error.code;
  context.logger.warn("tool call connection unusable", { toolId: tool.toolId, reason });
  return UNREADABLE.includes(reason) ? { missing: "connection_unreadable" } : { unavailable: reason };
}

/**
 * The shared credential of a server, resolved or decrypted for this call, or `-31004` without one.
 *
 * @param context - The MCP request's context with the caller and tenant.
 * @param call - The call with the tool and its server's credential mode and configured credential.
 * @returns The upstream headers, or the JSON-RPC error that refuses the call.
 */
async function sharedCredentialHeadersOf(
  context: IMcpRequestContext,
  call: IToolCallRequest,
): Promise<IToolCredential | { readonly error: IJsonRpcErrorObject }> {
  const { tool } = call;
  if (tool.credential === undefined)
    return { error: credentialUnavailable(call.exposedName, "not_configured") };
  const headers = await serverCredentialHeadersOf(context, {
    tenantId: context.caller.tenantId,
    server: { id: tool.serverId, url: tool.serverUrl },
    credential: tool.credential,
    signal: context.request.signal,
  });
  if (headers.isOk) return headers.value;
  const logged = headers.error.log?.["reason"];
  const reason = typeof logged === "string" ? logged : headers.error.code;
  context.logger.warn("tool call credential unavailable", { toolId: tool.toolId, reason });
  return { error: credentialUnavailable(call.exposedName, reason) };
}
