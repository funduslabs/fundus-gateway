import { err, type IResult, ok } from "@fundusstack/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import type { AuthorizationRequest } from "@fundusstack/secrets";
import type { OAuthConnectionClient } from "@fundusstack/secrets";
import type { z } from "zod";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { findServer } from "../../../repositories/findServer.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { connectionNotRequired } from "../errors/connectionNotRequired.ts";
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
    readonly oauth: OAuthConnectionClient;
    readonly server: IServerRow;
    readonly owner: { readonly tenantId: string; readonly principalId: string };
  },
): Promise<IResult<AuthorizationRequest, RequestError>> {
  const { oauth, server, owner } = input;
  const resolved = await resolveTarget(context, { oauth, server });
  if (!resolved.isOk) return resolved;
  const { target, client, redirectUri } = resolved.value;
  const started = await oauth.startAuthorization({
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
 * `createConnectionAuthorization`: starts a person's authorization at the
 * target system of an `oauth_per_person` server. It needs `mcp-gateway.use`
 * and `mcp-gateway.connect_accounts`, which only people hold (`403`
 * `permission_missing`); a server the person may
 * not connect to, missing or of another tenant is `404`, one of another mode
 * `409` `connection_not_required`, and without key management for tokens or a
 * known tenant origin `409` `connections_unavailable`. The target is found
 * (and a client registered there) once per server and configuration; the
 * authorization URL carries PKCE, the resource indicator and a `state` bound
 * to the tenant, the person and the server, usable once until it expires.
 * A target that cannot be used is `502` with the code of
 * `@fundusstack/secrets` (`oauth_discovery_failed`, …), one that does not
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
): Promise<IResult<OperationResult, RequestError>> {
  const { caller } = context;
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  const connecting = await requireTenantPermission(context, PERMISSIONS.connectAccounts);
  if (!connecting.isOk) return connecting;
  const { serverId } = document.data.attributes;
  const found = await withTenantTransaction(context, async (transaction) =>
    ok(await findServer(transaction, { serverId })),
  );
  if (!found.isOk) return found;
  const server = found.value;
  if (server === undefined || !mayConnect(server, caller.principal.id))
    return err(notFoundError("The server"));
  if (server.credentialMode !== "oauth_per_person") return err(connectionNotRequired(server.credentialMode));
  const oauthRead = await context.oauthConnections.clientOf(caller.tenantId);
  if (!oauthRead.isOk) return oauthRead;
  const oauth = oauthRead.value;
  const owner = { tenantId: caller.tenantId, principalId: caller.principal.id };
  // A target URL the gateway may not call (`oauth_url_forbidden`) is the target's fault, like its other failures.
  const authorization = await authorizationOf(context, { oauth, server, owner });
  if (!authorization.isOk) return authorization;
  const { id: stateId, url, expiresAt } = authorization.value;
  const id = createUuidV7();
  const stored = await withTenantTransaction(context, async (transaction) => {
    await insertAuthorization(transaction, {
      id,
      stateId,
      principalId: caller.principal.id,
      serverId,
      serverUrl: server.url,
      configuredAt: server.credentialUpdatedAt,
      expiresAt,
    });
    return ok(undefined);
  });
  if (!stored.isOk) return stored;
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
