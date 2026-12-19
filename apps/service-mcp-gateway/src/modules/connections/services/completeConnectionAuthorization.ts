import { ERROR_CODES, err, type IResult, isErrorCode, ok } from "@fundusstack/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { RequestError } from "@fundusstack/server";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { rejectedValueOf } from "../../../services/rejectedValueOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { oauthRedirectUriOf } from "../../../services/oauthRedirectUriOf.ts";
import { discoverConnectedServer } from "../../../services/discoverConnectedServer.ts";
import { findServer } from "../../../repositories/findServer.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { IConnectionServer } from "../../../interfaces/IConnectionServer.ts";
import { CONNECTIONS_PAGE_PATH } from "../../../constants/CONNECTIONS_PAGE_PATH.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { connectionRowOf } from "../../../services/connectionRowOf.ts";
import { consumeAuthorization } from "../repositories/consumeAuthorization.ts";
import { findTarget } from "../../../repositories/findTarget.ts";
import { saveConnection } from "../repositories/saveConnection.ts";
import { connectionActorOf } from "./connectionActorOf.ts";
import { sessionBindingOf } from "./sessionBindingOf.ts";
import { createUuidV7 } from "../../../services/createUuidV7.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/** The console page the person returns to, with the outcome for a server. */
function pageOf(
  serverId: string,
  outcome: { readonly isConnected: true } | { readonly error: string },
): string {
  const query = new URLSearchParams(
    "error" in outcome ? { server: serverId, error: outcome.error } : { connected: serverId },
  );
  return `${CONNECTIONS_PAGE_PATH}?${query.toString()}`;
}

/**
 * `completeConnectionAuthorization`: the callback of an authorization at a
 * server's target system, reached through the platform with the person's
 * session. A caller without `mcp-gateway.use` or
 * `mcp-gateway.connect_accounts`, which only people hold, is `403`
 * `permission_missing`. The `state` must have been issued to the caller for
 * this server and is used once, at this tenant's callback URL of the server; the code is exchanged with PKCE and the
 * grant stored encrypted as the caller's connection to the server
 * (connecting again replaces it) while the server is still reached at the
 * URL and with the configuration it was made for, with `mcp-gateway.connection.created`
 * naming the person by pseudonym. When the server waited for the caller,
 * who registered it, to connect, its tools are discovered with the new
 * token; a failure there leaves the server waiting and the
 * connection in place. Returns where the browser goes: the console's "My
 * connections" page with `connected=<serverId>`, or `error=<code>` (a code
 * of `@fundusstack/secrets` or of the gateway, never what the target said).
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
): Promise<IResult<string, RequestError>> {
  const { serverId } = input;
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  const connecting = await requireTenantPermission(context, PERMISSIONS.connectAccounts);
  if (!connecting.isOk) return connecting;
  const completed = await complete(context, input);
  if (completed.isOk) return completed;
  const { code } = completed.error;
  if (code === "not_found") return completed;
  const status = isErrorCode(code) ? ERROR_CODES[code].status : 500;
  if (status >= 500 && !code.startsWith("oauth_")) return completed;
  context.logger.debug("connection not completed", { serverId, reason: code });
  return ok(pageOf(serverId, { error: code }));
}

/** What a grant is made for: the server's URL and its OAuth configuration. */
function identityOf(server: IServerRow): IConnectionServer {
  return { id: server.id, url: server.url, configuredAt: server.credentialUpdatedAt };
}

/** Whether two identities of a server are the same. */
function sameIdentity(left: IConnectionServer, right: IConnectionServer): boolean {
  return left.url === right.url && left.configuredAt?.getTime() === right.configuredAt?.getTime();
}

/** The callback's work; a refusal fails with an error whose code the console shows. */
async function complete(
  context: IRequestContext,
  input: { readonly serverId: string; readonly parameters: Readonly<Record<string, unknown>> },
): Promise<IResult<string, RequestError>> {
  const { serverId, parameters } = input;
  const { caller } = context;
  const fail = (code: string) => ok(pageOf(serverId, { error: code }));
  const client = await context.oauthConnections.clientOf(caller.tenantId);
  if (!client.isOk) return client;
  const oauth = client.value;
  const principalId = caller.principal.id;
  const found = await withTenantTransaction(context, async (transaction) => {
    const server = await findServer(transaction, { serverId });
    if (server === undefined || server.credentialMode !== "oauth_per_person") {
      return err(notFoundError("The server"));
    }
    const target = await findTarget(transaction, identityOf(server));
    return ok({ server, target });
  });
  if (!found.isOk) return found;
  const { server, target } = found.value;
  // The target changed since the authorization started: its state names another client or issuer.
  if (target === undefined) return fail("oauth_state_invalid");
  // The callback must arrive where this tenant's authorizations of the server are sent back to.
  if (oauthRedirectUriOf(context, serverId) !== target.redirectUri) return fail("oauth_callback_invalid");
  // A new row id each time: connecting again replaces the person's connection, tokens bound to the new row.
  const connectionId = createUuidV7();
  const owner = { tenantId: caller.tenantId, principalId };
  const associatedData = connectionRowOf(connectionId);
  const completed = await oauth.completeAuthorization({
    target: target.target,
    client: target.client,
    owner,
    sessionBinding: sessionBindingOf({ ...owner, serverId }),
    redirectUri: target.redirectUri,
    parameters,
    associatedData,
    // The secrets package takes a callback that rejects on failure.
    consumeState: async (stateId) =>
      rejectedValueOf(
        await withTenantTransaction(context, async (transaction) =>
          ok(await consumeAuthorization(transaction, { stateId, principalId, server: identityOf(server) })),
        ),
      ),
    signal: context.request.signal,
  });
  if (!completed.isOk) return err(requestErrorOfStack(completed.error));
  const grant = completed.value;
  const saved = await withTenantTransaction(context, async (transaction) => {
    // The server must still be reached at the URL and with the configuration the grant was made for.
    const locked = await findServer(transaction, { serverId, shouldLock: true });
    if (locked === undefined || !sameIdentity(identityOf(locked), identityOf(server))) return ok(false);
    await saveConnection(transaction, {
      id: connectionId,
      principalId,
      serverId,
      serverUrl: server.url,
      grant,
    });
    const actor = await connectionActorOf(context, transaction);
    if (!actor.isOk) return actor;
    const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: "mcp-gateway.connection.created",
      actor: actor.value,
      data: { serverId },
    });
    if (!emitted.isOk) return emitted;
    return ok(true);
  });
  if (!saved.isOk) return saved;
  if (!saved.value) return fail("oauth_state_invalid");
  if (server.status === "discovery_pending" && server.registeredById === principalId) {
    const token = oauth.accessTokenOf({ grant, owner, associatedData });
    if (!token.isOk) return err(requestErrorOfStack(token.error));
    const discovered = await discoverConnectedServer(context, {
      serverId,
      url: server.url,
      credentialHeaders: { authorization: `Bearer ${token.value}` },
    });
    if (!discovered.isOk) {
      if (discovered.error.code === "internal") return discovered;
      context.logger.debug("pending discovery after connecting failed", {
        serverId,
        reason: discovered.error.code,
      });
    }
  }
  return ok(pageOf(serverId, { isConnected: true }));
}
