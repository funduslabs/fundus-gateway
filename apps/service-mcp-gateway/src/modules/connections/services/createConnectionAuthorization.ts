import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { IAuthorizationRequest } from "@fundusstack/server-sdk/secrets";
import type { IOAuthConnectionClient } from "@fundusstack/server-sdk/secrets";
import type { z } from "zod";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { findServer } from "../../../repositories/findServer.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { connectionNotRequired } from "../errors/connectionNotRequired.ts";
import { requireFeature } from "../../../services/requireFeature.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { insertAuthorization } from "../repositories/insertAuthorization.ts";
import type { connectionAuthorizationsCreateDocumentSchema } from "../schemas/connectionAuthorizationsCreateDocumentSchema.ts";
import { resolveTarget } from "./resolveTarget.ts";
import { sessionBindingOf } from "./sessionBindingOf.ts";
import { createUuidV7 } from "../../../services/createUuidV7.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/**
 * Whether a person may connect to a server: anyone with
 * `mcp-gateway.use` to an approved one, and the person who registered it to
 * one that is not rejected, so a server waiting for their connection can be
 * discovered.
 */
function mayConnect(row: IServerRow, principalId: string): boolean {
  return row.status === "approved" || (row.registeredById === principalId && row.status !== "rejected");
}

/** The target of the server and the person's authorization URL there. */
async function authorizationOf(
  context: IRequestContext,
  input: {
    readonly oauth: IOAuthConnectionClient;
    readonly server: IServerRow;
    readonly owner: { readonly tenantId: string; readonly principalId: string };
  },
): Promise<IResult<IAuthorizationRequest, IRequestError>> {
  const { oauth, server, owner } = input;
  const resolved = await resolveTarget(context, { oauth, server });
  if (!resolved.isOk) return resolved;
  const { target, client, redirectUri } = resolved.value;
  const started = oauth.startAuthorization({
    target,
    client,
    owner,
    redirectUri,
    sessionBinding: sessionBindingOf({ ...owner, serverId: server.id }),
    ...(server.oauthScopes === null ? {} : { scopes: server.oauthScopes }),
    context: server.id,
  });
  return started.isOk ? started : err(requestErrorOfStack(started.error));
}

/**
 * The server the caller connects to: `404` when it is missing, of another
 * tenant or not one the person may connect to, `409` `connection_not_required` when it is not `oauth_per_person`.
 *
 * @param context - The request context of the person connecting.
 * @param serverId - The server's ID.
 * @returns The server's row, or the `404` or `409`.
 */
async function connectableServerOf(
  context: IRequestContext,
  serverId: string,
): Promise<IResult<IServerRow, IRequestError>> {
  const found = await withTenantTransaction(context, async (transaction) =>
    ok(await findServer(transaction, { serverId })),
  );
  if (!found.isOk) return found;
  const server = found.value;
  if (server === undefined || !mayConnect(server, context.caller.principal.id))
    return err(notFoundError("The server"));
  if (server.credentialMode !== "oauth_per_person") return err(connectionNotRequired(server.credentialMode));
  return ok(server);
}

/**
 * Stores the started authorization, its `state` bound to the person and the
 * server's URL and configuration, usable once until it expires.
 *
 * @param context - The request context of the person connecting.
 * @param input - The server and the started authorization.
 * @returns The new authorization's ID, or the error of the transaction.
 */
async function storeAuthorization(
  context: IRequestContext,
  input: { readonly server: IServerRow; readonly authorization: IAuthorizationRequest },
): Promise<IResult<string, IRequestError>> {
  const { server, authorization } = input;
  const id = createUuidV7();
  const stored = await withTenantTransaction(context, async (transaction) => {
    await insertAuthorization(transaction, {
      id,
      stateId: authorization.id,
      principalId: context.caller.principal.id,
      serverId: server.id,
      serverUrl: server.url,
      configuredAt: server.credentialUpdatedAt,
      expiresAt: authorization.expiresAt,
    });
    return ok(undefined);
  });
  return stored.isOk ? ok(id) : stored;
}

/**
 * `createConnectionAuthorization`: starts a person's authorization at the
 * target system of an `oauth_per_person` server. It needs `mcp-gateway.use`
 * and `mcp-gateway.connect_accounts`, which only people hold (`403`
 * `permission_missing`), and the feature `connect_accounts`, which is off in demos (`requireFeature`); a server the person may
 * not connect to, missing or of another tenant is `404`, one of another mode
 * `409` `connection_not_required`, and without key management for tokens or a
 * known tenant origin `409` `connections_unavailable`. The target is found
 * (and a client registered there) once per server and configuration; the
 * authorization URL carries PKCE, the resource indicator and a `state` bound
 * to the tenant, the person and the server, usable once until it expires.
 * A target that cannot be used is `502` with the code of
 * `@fundusstack/server-sdk/secrets` (`oauth_discovery_failed`, …), one that does not
 * answer `503` `oauth_target_unavailable`. Writes no event: the connection,
 * once authorized, is the state change (`mcp-gateway.connection.created`).
 *
 * @param context - The request context of the person connecting.
 * @param document - The request document, naming the server to connect to.
 * @returns A `201` with the `connection-authorizations` resource holding the authorization URL and its expiry.
 */
export async function createConnectionAuthorization(
  context: IRequestContext,
  document: z.output<typeof connectionAuthorizationsCreateDocumentSchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const { caller } = context;
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  const connecting = await requireTenantPermission(context, PERMISSIONS.connectAccounts);
  if (!connecting.isOk) return connecting;
  const available = await requireFeature(context, "connect_accounts");
  if (!available.isOk) return available;
  const { serverId } = document.data.attributes;
  const connectable = await connectableServerOf(context, serverId);
  if (!connectable.isOk) return connectable;
  const server = connectable.value;
  const oauthRead = await context.oauthConnections.clientOf(caller.tenantId);
  if (!oauthRead.isOk) return oauthRead;
  const oauth = oauthRead.value;
  const owner = { tenantId: caller.tenantId, principalId: caller.principal.id };
  // A target URL the gateway may not call (`oauth_url_forbidden`) is the target's fault, like its other failures.
  const authorization = await authorizationOf(context, { oauth, server, owner });
  if (!authorization.isOk) return authorization;
  const { url, expiresAt } = authorization.value;
  const stored = await storeAuthorization(context, { server, authorization: authorization.value });
  if (!stored.isOk) return stored;
  const id = stored.value;
  return ok(
    createResourceResult({
      status: 201,
      resource: {
        type: "connection-authorizations",
        id,
        attributes: { serverId, authorizationUrl: url, expiresAt: expiresAt.toISOString() },
      },
    }),
  );
}
