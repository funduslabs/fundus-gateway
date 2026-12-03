import { eventPrefix } from "@funduslabs/mcp-gateway-contracts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { gatewayActor } from "../../../shared/gatewayActor.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { deleteAuthorizationsOf } from "../repositories/deleteAuthorizationsOf.ts";
import { deleteConnection } from "../repositories/deleteConnection.ts";
import { findConnectionsOf } from "../repositories/findConnectionsOf.ts";
import { revokeAtTarget } from "./revokeAtTarget.ts";

/** At most this many connections of one person, one per server, are revoked in one go. */
const PERSON_LIMIT = 10_000;

/**
 * Revokes every connection of a person the platform deleted or deactivated
 * (ADR 0032 §2, §3), inside the caller's tenant transaction: each grant is
 * revoked at its target where the target offers revocation, its tokens are
 * deleted and `mcp_gateway.connection_revoked` is emitted with the gateway
 * as actor (the person is about to lose their pseudonym, and a pseudonymous
 * actor would pair it with the platform's event). Authorizations the person
 * started and not completed are deleted too. Returns how many connections
 * were revoked.
 */
export async function revokeConnectionsOfPerson(
  context: Pick<ApplicationContext, "oauthConnections" | "logger">,
  transaction: TenantTransaction,
  input: { readonly userId: string },
): Promise<number> {
  const rows = await findConnectionsOf(transaction, { principalId: input.userId, limit: PERSON_LIMIT });
  const outbox = outboxTransactionOf(transaction);
  for (const row of rows) {
    const atTarget = await revokeAtTarget(context, { transaction, row });
    context.logger.info("connection revoked", { serverId: row.serverId, atTarget });
    await deleteConnection(transaction, row.id);
    await gatewayOutbox.emitEvent(outbox, {
      type: `${eventPrefix}.connection_revoked`,
      actor: gatewayActor,
      data: { serverId: row.serverId },
    });
  }
  await deleteAuthorizationsOf(transaction, input.userId);
  return rows.length;
}
