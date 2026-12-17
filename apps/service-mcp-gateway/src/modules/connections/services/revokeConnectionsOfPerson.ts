import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { gatewayActor } from "../../../shared/gatewayActor.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { deleteAuthorizationsOf } from "../repositories/deleteAuthorizationsOf.ts";
import { deleteConnectionRow } from "../repositories/deleteConnectionRow.ts";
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
 */
export async function revokeConnectionsOfPerson(
  context: Pick<ApplicationContext, "oauthConnections" | "logger">,
  transaction: TenantTransaction,
  input: { readonly userId: string },
): Promise<IResult<number, RequestError>> {
  const rows = await findConnectionsOf(transaction, { principalId: input.userId, limit: PERSON_LIMIT });
  const outbox = outboxTransactionOf(transaction);
  for (const row of rows) {
    const atTarget = await revokeAtTarget(context, { transaction, row });
    if (!atTarget.isOk) return atTarget;
    context.logger.debug("connection revoked", { serverId: row.serverId, atTarget: atTarget.value });
    await deleteConnectionRow(transaction, row.id);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.connection.revoked",
      actor: gatewayActor,
      data: { serverId: row.serverId },
    });
    if (!emitted.isOk) return emitted;
  }
  await deleteAuthorizationsOf(transaction, input.userId);
  return ok(rows.length);
}
