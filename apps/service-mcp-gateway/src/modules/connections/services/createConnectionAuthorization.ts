import { FundusError, isFundusError } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import type { AuthorizationRequest } from "@fundusstack/secrets";
import type { GatewayOAuthClient } from "../../../shared/secrets/interfaces/GatewayOAuthClient.ts";
import type { z } from "zod";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findServer, type ServerRow } from "../../servers/index.ts";
import { connectionNeedsUser } from "../connectionNeedsUser.ts";
import { connectionNotRequired } from "../connectionNotRequired.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import { insertAuthorization } from "../repositories/insertAuthorization.ts";
import type { connectionAuthorizationsCreateDocumentSchema } from "../schemas/connectionAuthorizationsCreateDocumentSchema.ts";
import { resolveTarget } from "./resolveTarget.ts";
import { sessionBindingOf } from "./sessionBindingOf.ts";
import { createUuidV7 } from "../../../shared/ids/createUuidV7.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * Whether a person may connect to a server: anyone with
 * `mcp-gateway.use` to an approved one, and the person who registered it to
 * one that is not rejected, so a server waiting for their connection can be
 * discovered.
 */
function mayConnect(row: ServerRow, principalId: string): boolean {
  return row.status === "approved" || (row.registeredById === principalId && row.status !== "rejected");
}

/** The target of the server and the person's authorization URL there. */
async function authorizationOf(
  context: RequestContext,
  input: {
    readonly oauth: GatewayOAuthClient;
    readonly server: ServerRow;
    readonly owner: { readonly tenantId: string; readonly principalId: string };
  },
): Promise<AuthorizationRequest> {
  const { oauth, server, owner } = input;
  const { target, client, redirectUri } = await resolveTarget(context, { oauth, server });
  return oauth.startAuthorization({
    target,
    client,
    owner,
    redirectUri,
    sessionBinding: sessionBindingOf({ ...owner, serverId: server.id }),
    ...(server.oauthScopes === null ? {} : { scopes: server.oauthScopes }),
    context: server.id,
  });
}

/**
 * `createConnectionAuthorization`: starts a person's authorization at the
 * target system of an `oauth_per_person` server. Only users
 * connect accounts (`403` `connection_needs_user`), with `mcp-gateway.use`
 * (`403` `permission_missing`); a server the person may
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
 */
export async function createConnectionAuthorization(
  context: RequestContext,
  document: z.output<typeof connectionAuthorizationsCreateDocumentSchema>,
): Promise<OperationResult> {
  const { caller } = context;
  // Until FUN-272: people-only permissions in the platform.
  if (caller.principal.type !== "user") throw connectionNeedsUser();
  valueOf(await requireTenantPermission(context, permissions.use));
  const { serverId } = document.data.attributes;
  const server = await withTenantTransactionThrowing(context, (transaction) =>
    findServer(transaction, { serverId }),
  );
  if (server === undefined || !mayConnect(server, caller.principal.id))
    throw fundusErrorOf(notFoundError("The server"));
  if (server.credentialMode !== "oauth_per_person") throw connectionNotRequired(server.credentialMode);
  const oauth = await context.oauthConnections.clientOf(caller.tenantId);
  const owner = { tenantId: caller.tenantId, principalId: caller.principal.id };
  const authorization = await authorizationOf(context, { oauth, server, owner }).catch((error: unknown) => {
    // A target URL the gateway may not call is the target's fault, like its other failures.
    if (isFundusError(error) && error.code === "oauth_url_forbidden") {
      throw new FundusError(error.code, error.message, { status: 502 });
    }
    throw error;
  });
  const id = createUuidV7();
  await withTenantTransactionThrowing(context, (transaction) =>
    insertAuthorization(transaction, {
      id,
      stateId: authorization.id,
      principalId: caller.principal.id,
      serverId,
      serverUrl: server.url,
      configuredAt: server.credentialUpdatedAt,
      expiresAt: authorization.expiresAt,
    }),
  );
  return createResourceResult({
    status: 201,
    resource: {
      type: "connection-authorizations",
      id,
      attributes: {
        serverId,
        authorizationUrl: authorization.url,
        expiresAt: authorization.expiresAt.toISOString(),
      },
    },
  });
}
