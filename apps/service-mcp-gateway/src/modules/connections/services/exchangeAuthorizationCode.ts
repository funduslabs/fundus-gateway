import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IOAuthGrant } from "@fundusstack/server-sdk/secrets";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { rejectedValueOf } from "../../../services/rejectedValueOf.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";
import type { IExchangeAuthorizationCodeArgs } from "../interfaces/IExchangeAuthorizationCodeArgs.ts";
import { consumeAuthorization } from "../repositories/consumeAuthorization.ts";
import { connectionServerOf } from "./connectionServerOf.ts";
import { sessionBindingOf } from "./sessionBindingOf.ts";

/**
 * Exchanges the callback's code for a grant with PKCE; the `state` must
 * have been issued to the caller for this server and is used once.
 *
 * @param context - The request context of the person completing the authorization.
 * @param input - The tenant's client, the server, its target, the grant's owner and row, and the callback's parameters.
 * @returns The grant, or the error whose code the console shows.
 */
export async function exchangeAuthorizationCode(
  context: IRequestContext,
  input: IExchangeAuthorizationCodeArgs,
): Promise<IResult<IOAuthGrant, IRequestError>> {
  const { target, owner, server } = input;
  const completed = await input.oauth.completeAuthorization({
    target: target.target,
    client: target.client,
    owner,
    sessionBinding: sessionBindingOf({ ...owner, serverId: server.id }),
    redirectUri: target.redirectUri,
    parameters: input.parameters,
    associatedData: input.associatedData,
    // The secrets package takes a callback that rejects on failure.
    consumeState: async (stateId) =>
      rejectedValueOf(
        await withTenantTransaction(context, async (transaction) =>
          ok(
            await consumeAuthorization(transaction, {
              stateId,
              principalId: owner.principalId,
              server: connectionServerOf(server),
            }),
          ),
        ),
      ),
    signal: context.request.signal,
  });
  if (!completed.isOk) return err(requestErrorOfStack(completed.error));
  // The target may take long; a permission revoked meanwhile must not let the connection through.
  const stillPermitted = await requireTenantPermission(context, PERMISSIONS.connectAccounts);
  return stillPermitted.isOk ? ok(completed.value) : stillPermitted;
}
