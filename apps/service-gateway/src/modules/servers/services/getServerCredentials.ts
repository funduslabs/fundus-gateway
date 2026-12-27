import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { OBJECT_PERMISSIONS } from "../../../constants/OBJECT_PERMISSIONS.ts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { oauthRedirectUriOf } from "../../../services/oauthRedirectUriOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { serverCredentialsResourceOf } from "./serverCredentialsResourceOf.ts";
import { findServer } from "../../../repositories/findServer.ts";

/**
 * `getServerCredentials`: the credential configuration of a server with its
 * strong `ETag`, for an `oauth_per_person` server with its callback URL. Only for those who may change it
 * (`gateway/server#manage`): the reference names where a
 * secret of the target system lies. Missing, of another tenant or not
 * manageable it is `404`.
 *
 * @param context - The request, with the caller whose permission on the server is checked.
 * @param serverId - The ID of the server.
 * @returns The `200` result with the `server-credentials` resource, or the `404` or read error.
 */
export async function getServerCredentials(
  context: IRequestContext,
  serverId: string,
): Promise<IResult<IOperationResult, IRequestError>> {
  const manages = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, serverId);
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
