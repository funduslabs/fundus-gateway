import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { oauthRedirectUriOf } from "../../../shared/http/oauthRedirectUriOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { serverCredentialsResourceOf } from "../mappers/serverCredentialsResourceOf.ts";
import { findServer } from "../repositories/findServer.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * `getServerCredentials`: the credential configuration of a server with its
 * strong `ETag`, for an `oauth_per_person` server with its callback URL. Only for those who may change it
 * (`mcp_gateway/server#manage`): the reference names where a
 * secret of the target system lies. Missing, of another tenant or not
 * manageable it is `404`.
 */
export async function getServerCredentials(
  context: RequestContext,
  serverId: string,
): Promise<OperationResult> {
  if (!valueOf(await holdsObjectPermission(context, objectPermissions.serverManage, serverId))) {
    throw fundusErrorOf(notFoundError("The server"));
  }
  const row = await withTenantTransactionThrowing(context, (transaction) =>
    findServer(transaction, { serverId }),
  );
  if (row === undefined) throw fundusErrorOf(notFoundError("The server"));
  return createResourceResult({
    status: 200,
    resource: serverCredentialsResourceOf(row, oauthRedirectUriOf(context, serverId)),
  });
}
