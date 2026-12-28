import { ERROR_CODES, err, type IResult, isErrorCode, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import type { IOAuthGrant } from "@fundusstack/server-sdk/secrets";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { oauthRedirectUriOf } from "../../../services/oauthRedirectUriOf.ts";
import { discoverConnectedServer } from "../../../services/discoverConnectedServer.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { CONNECTIONS_PAGE_PATH } from "../../../constants/CONNECTIONS_PAGE_PATH.ts";
import { requireFeature } from "../../../services/requireFeature.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { connectionRowOf } from "../../../services/connectionRowOf.ts";
import { findTarget } from "../../../repositories/findTarget.ts";
import type { IExchangeAuthorizationCodeArgs } from "../interfaces/IExchangeAuthorizationCodeArgs.ts";
import { connectionServerOf } from "./connectionServerOf.ts";
import { exchangeAuthorizationCode } from "./exchangeAuthorizationCode.ts";
import { saveConnectionGrant } from "./saveConnectionGrant.ts";
import { createUuidV7 } from "../../../services/createUuidV7.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/** The console page the person returns to, with the outcome for a server. */
function pageOf(
  serverId: string,
  outcome:
    | { readonly isConnected: true; readonly discovery?: string | undefined }
    | { readonly error: string },
): string {
  const query = new URLSearchParams(
    "error" in outcome
      ? { server: serverId, error: outcome.error }
      : { connected: serverId, ...(outcome.discovery === undefined ? {} : { discovery: outcome.discovery }) },
  );
  return `${CONNECTIONS_PAGE_PATH}?${query.toString()}`;
}

/**
 * `completeConnectionAuthorization`: the callback of an authorization at a
 * server's target system, reached through the platform with the person's
 * session. A caller without `gateway.use` or
 * `gateway.connect_accounts`, which only people hold, is `403`
 * `permission_missing`, and in a demo, where the feature `connect_accounts` is off, so is everyone
 * (`requireFeature`). The `state` must have been issued to the caller for
 * this server and is used once, at this tenant's callback URL of the server; the code is exchanged with PKCE and the
 * grant stored encrypted as the caller's connection to the server
 * (connecting again replaces it) while the server is still reached at the
 * URL and with the configuration it was made for, with `gateway.connection.created`
 * naming the person by pseudonym. When the server waited for the caller,
 * who registered it, to connect, its tools are discovered with the new
 * token; a failure there leaves the server waiting and the
 * connection in place, is logged as a warning and named by `discovery=<code>`. Returns where the browser goes: the
 * console's "My connections" page with `connected=<serverId>`, or `error=<code>` (a code
 * of `@fundusstack/server-sdk/secrets` or of the gateway, never what the target said).
 * A server that is missing, of another tenant or not `oauth_per_person` is
 * `404`: no authorization of the gateway leads there.
 *
 * @param context - The request context of the person completing the authorization.
 * @param input - The server's ID from the callback URL and the callback's query parameters (`code`, `state`, …).
 * @returns The path of the console page to redirect to, or the error for a refusal that is not shown on that page.
 */
export async function completeConnectionAuthorization(
  context: IRequestContext,
  input: { readonly serverId: string; readonly parameters: Readonly<Record<string, unknown>> },
): Promise<IResult<string, IRequestError>> {
  const { serverId } = input;
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  const connecting = await requireTenantPermission(context, PERMISSIONS.connectAccounts);
  if (!connecting.isOk) return connecting;
  const available = await requireFeature(context, "connect_accounts");
  if (!available.isOk) return available;
  const completed = await complete(context, input);
  if (completed.isOk) return completed;
  const { code } = completed.error;
  if (code === "not_found") return completed;
  const status = isErrorCode(code) ? ERROR_CODES[code].status : 500;
  if (status >= 500 && !code.startsWith("oauth_")) return completed;
  context.logger.debug("connection not completed", { serverId, reason: code });
  return ok(pageOf(serverId, { error: code }));
}

/**
 * The server, which must be `oauth_per_person` (`404` otherwise), and its target system as the gateway found it.
 *
 * @param context - The request's context.
 * @param serverId - The server's ID from the callback URL.
 * @returns The server and its target, if any, or the `404`.
 */
async function findServerAndTarget(context: IRequestContext, serverId: string) {
  return withTenantTransaction(context, async (transaction) => {
    const server = await findServer(transaction, { serverId });
    if (server === undefined || server.credentialMode !== "oauth_per_person") {
      return err(notFoundError("The server"));
    }
    const target = await findTarget(transaction, connectionServerOf(server));
    return ok({ server, target });
  });
}

/**
 * When the server waited for the caller, who registered it, to connect,
 * discovers its tools with the new token; a failure there other than
 * `internal` leaves the server waiting and the connection in place, and
 * is logged here as a warning, with the upstream facts, since nothing else reports it.
 *
 * @param context - The request's context.
 * @param input - The tenant's client, the server, the grant, its owner and its row.
 * @returns The code of a discovery that failed, `undefined` otherwise, or the error of the token or of an `internal`
 *   discovery failure.
 */
async function discoverIfPending(
  context: IRequestContext,
  input: Pick<IExchangeAuthorizationCodeArgs, "oauth" | "server" | "owner" | "associatedData"> & {
    readonly grant: IOAuthGrant;
  },
): Promise<IResult<string | undefined, IRequestError>> {
  const { server, owner } = input;
  if (server.status !== "discovery_pending" || server.registeredById !== owner.principalId)
    return ok(undefined);
  const token = input.oauth.accessTokenOf({
    grant: input.grant,
    owner,
    associatedData: input.associatedData,
  });
  if (!token.isOk) return err(requestErrorOfStack(token.error));
  const discovered = await discoverConnectedServer(context, {
    serverId: server.id,
    url: server.url,
    credentialHeaders: { authorization: `Bearer ${token.value}` },
  });
  if (discovered.isOk) return ok(undefined);
  if (discovered.error.code === "internal") return discovered;
  const fields = { reason: discovered.error.code, ...discovered.error.log };
  context.logger.warn("pending discovery after connecting failed", { serverId: server.id, ...fields });
  return ok(String(fields.reason));
}

/**
 * The callback's work; a refusal fails with an error whose code the console shows.
 *
 * @param context - The request context of the person completing the authorization.
 * @param input - The server's ID and the callback's query parameters.
 * @returns The path of the console page to redirect to, or the error of a refusal.
 */
async function complete(
  context: IRequestContext,
  input: { readonly serverId: string; readonly parameters: Readonly<Record<string, unknown>> },
): Promise<IResult<string, IRequestError>> {
  const { serverId, parameters } = input;
  const { caller } = context;
  const fail = (code: string) => ok(pageOf(serverId, { error: code }));
  const client = await context.oauthConnections.clientOf(caller.tenantId);
  if (!client.isOk) return client;
  const oauth = client.value;
  const found = await findServerAndTarget(context, serverId);
  if (!found.isOk) return found;
  const { server, target } = found.value;
  // The target changed since the authorization started: its state names another client or issuer.
  if (target === undefined) return fail("oauth_state_invalid");
  // The callback must arrive where this tenant's authorizations of the server are sent back to.
  if (oauthRedirectUriOf(context, serverId) !== target.redirectUri) return fail("oauth_callback_invalid");
  // A new row id each time: connecting again replaces the person's connection, tokens bound to the new row.
  const connectionId = createUuidV7();
  const owner = { tenantId: caller.tenantId, principalId: caller.principal.id };
  const associatedData = connectionRowOf(connectionId);
  const exchanged = { oauth, server, target, owner, associatedData, parameters };
  const completed = await exchangeAuthorizationCode(context, exchanged);
  if (!completed.isOk) return completed;
  const grant = completed.value;
  const saved = await saveConnectionGrant(context, { server, connectionId, grant });
  if (!saved.isOk) return saved;
  if (!saved.value) return fail("oauth_state_invalid");
  const discovered = await discoverIfPending(context, { ...exchanged, grant });
  if (!discovered.isOk) return discovered;
  return ok(pageOf(serverId, { isConnected: true, discovery: discovered.value }));
}
