import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IOAuthGrant } from "@fundusstack/server-sdk/secrets";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { IConnectionServer } from "../../../interfaces/IConnectionServer.ts";
import { saveConnection } from "../repositories/saveConnection.ts";
import { connectionActorOf } from "./connectionActorOf.ts";
import { connectionServerOf } from "./connectionServerOf.ts";

/**
 * Whether two identities of a server are the same.
 *
 * @param left - One identity.
 * @param right - The other.
 * @returns Whether URL and configuration time agree.
 */
function sameIdentity(left: IConnectionServer, right: IConnectionServer): boolean {
  return left.url === right.url && left.configuredAt?.getTime() === right.configuredAt?.getTime();
}

/**
 * Stores the grant as the caller's connection to the server (connecting
 * again replaces it) and queues `mcp-gateway.connection.created`, while the
 * server is still reached at the URL and with the configuration the grant was made for.
 *
 * @param context - The request context of the person completing the authorization.
 * @param input - The server as the authorization found it, the new connection's ID and the grant.
 * @returns Whether it was stored, `false` when the server changed meanwhile, or the error of the event.
 */
export async function saveConnectionGrant(
  context: IRequestContext,
  input: { readonly server: IServerRow; readonly connectionId: string; readonly grant: IOAuthGrant },
): Promise<IResult<boolean, IRequestError>> {
  const { server } = input;
  const serverId = server.id;
  return withTenantTransaction(context, async (transaction) => {
    // The server must still be reached at the URL and with the configuration the grant was made for.
    const locked = await findServer(transaction, { serverId, shouldLock: true });
    if (locked === undefined || !sameIdentity(connectionServerOf(locked), connectionServerOf(server))) {
      return ok(false);
    }
    await saveConnection(transaction, {
      id: input.connectionId,
      principalId: context.caller.principal.id,
      serverId,
      serverUrl: server.url,
      grant: input.grant,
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
}
