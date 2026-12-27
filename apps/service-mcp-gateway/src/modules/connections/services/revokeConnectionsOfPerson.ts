import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { GATEWAY_ACTOR } from "../../../constants/GATEWAY_ACTOR.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { deleteAuthorizationsOf } from "../repositories/deleteAuthorizationsOf.ts";
import { deleteConnectionRow } from "../../../repositories/deleteConnectionRow.ts";
import { findConnectionsOf } from "../repositories/findConnectionsOf.ts";
import { revokeAtTarget } from "./revokeAtTarget.ts";

/** At most this many connections of one person, one per server, are revoked in one go. */
const PERSON_LIMIT = 10_000;

/**
 * Revokes every connection of a person the platform deleted or deactivated, inside the caller's tenant transaction: each grant is
 * revoked at its target where the target offers revocation, its tokens are
 * deleted and `mcp-gateway.connection.revoked` is emitted with the gateway
 * as actor (the person is about to lose their pseudonym, and a pseudonymous
 * actor would pair it with the platform's event). Authorizations the person
 * started and not completed are deleted too. Returns how many connections
 * were revoked.
 *
 * @param context - The OAuth connections client and the logger.
 * @param transaction - The caller's tenant transaction.
 * @param input - The platform's user ID of the person.
 * @returns The number of revoked connections.
 */
export async function revokeConnectionsOfPerson(
  context: Pick<IApplicationContext, "oauthConnections" | "logger">,
  transaction: ITenantTransaction,
  input: { readonly userId: string },
): Promise<IResult<number, IRequestError>> {
  const rows = await findConnectionsOf(transaction, { principalId: input.userId, limit: PERSON_LIMIT });
  const outbox = outboxTransactionOf(transaction);
  for (const row of rows) {
    const atTarget = await revokeAtTarget(context, { transaction, row });
    if (!atTarget.isOk) return atTarget;
    context.logger.debug("connection revoked", { serverId: row.serverId, atTarget: atTarget.value });
    await deleteConnectionRow(transaction, row.id);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.connection.revoked",
      actor: GATEWAY_ACTOR,
      data: { serverId: row.serverId },
    });
    if (!emitted.isOk) return emitted;
  }
  await deleteAuthorizationsOf(transaction, input.userId);
  return ok(rows.length);
}
