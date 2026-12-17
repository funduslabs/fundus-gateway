import { err, type IResult, ok } from "@fundusstack/core";
import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { oauthRedirectUriOf } from "../../../shared/http/oauthRedirectUriOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { serverCredentialsResourceOf } from "../mappers/serverCredentialsResourceOf.ts";
import { findServer } from "../repositories/findServer.ts";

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
): Promise<IResult<OperationResult, RequestError>> {
  const manages = await holdsObjectPermission(context, objectPermissions.serverManage, serverId);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(notFoundError("The server"));
  const row = await withTenantTransaction(context, async (transaction) => {
    const found = await findServer(transaction, { serverId });
    return found === undefined ? err(notFoundError("The server")) : ok(found);
  });
  if (!row.isOk) return row;
  return ok(
    createResourceResult({
      status: 200,
      resource: serverCredentialsResourceOf(row.value, oauthRedirectUriOf(context, serverId)),
    }),
  );
}
