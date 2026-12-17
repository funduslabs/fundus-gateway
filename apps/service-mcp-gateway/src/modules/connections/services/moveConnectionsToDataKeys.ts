import { isFundusError } from "@fundusstack/core";
import type { GatewayOAuthClient } from "../../../shared/secrets/interfaces/GatewayOAuthClient.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { withBackgroundTenantTransactionThrowing } from "../../../shared/database/withBackgroundTenantTransactionThrowing.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { connectionRowOf } from "../mappers/connectionRowOf.ts";
import { connectionTargetOf } from "../mappers/connectionTargetOf.ts";
import { grantOf } from "../mappers/grantOf.ts";
import { findConnectionTenants } from "../repositories/findConnectionTenants.ts";
import { findConnectionsOf } from "../repositories/findConnectionsOf.ts";
import { findTargetsOf } from "../repositories/findTargetsOf.ts";
import { updateConnectionTokens } from "../repositories/updateConnectionTokens.ts";
import { updateTargetClient } from "../repositories/updateTargetClient.ts";
import { withConnectionKeyMoveTransaction } from "../repositories/withConnectionKeyMoveTransaction.ts";

/** At most this many connections of one tenant are moved in one go; the next start moves the rest. */
const TENANT_LIMIT = 100_000;

/**
 * Moves people's tokens and the secrets of registered clients from the key
 * ring `connections.encryptionKeys` to the data key of their tenant, with
 * the same binding, while that key ring is configured: each tenant's rows
 * locked in a transaction of that tenant, writing only rows that changed,
 * so every start may run it again. A row that does not decrypt stays as it
 * is and is logged by its code (the person connects again); a tenant whose
 * data is being purged is skipped. Returns how many rows it moved; once
 * a start reports none, the operator removes `connections.encryptionKeys`.
 */
export async function moveConnectionsToDataKeys(
  context: Pick<ApplicationContext, "oauthConnections" | "database" | "start" | "logger">,
): Promise<number> {
  const connections = context.oauthConnections;
  if (connections === undefined || !connections.hasPreviousKeyRing) return 0;
  const tenants = await withConnectionKeyMoveTransaction(context, findConnectionTenants);
  let moved = 0;
  for (const tenantId of tenants) {
    // Before the transaction: the data key may be read with a connection of its own.
    const oauth = await connections.clientOf(tenantId);
    try {
      moved += await withBackgroundTenantTransactionThrowing(context, {
        tenantId,
        work: (transaction) => moveTenant(context, { oauth, transaction }),
      });
    } catch (error) {
      if (!isFundusError(error) || error.code !== "tenant_purging") throw error;
    }
  }
  return moved;
}

/** Moves the rows of the transaction's tenant; returns how many changed. */
async function moveTenant(
  context: Pick<ApplicationContext, "logger">,
  input: { readonly oauth: GatewayOAuthClient; readonly transaction: TenantTransaction },
): Promise<number> {
  const { oauth, transaction } = input;
  const { tenantId } = transaction;
  let moved = 0;
  const notMoved = (error: unknown, fields: Readonly<Record<string, string>>): void => {
    if (!isFundusError(error)) throw error;
    context.logger.warn("not moved to the data key", { ...fields, reason: error.code });
  };
  for (const row of await findConnectionsOf(transaction, { limit: TENANT_LIMIT })) {
    try {
      const grant = grantOf(row);
      const owner = { tenantId, principalId: row.principalId };
      const next = oauth.reEncryptGrant({ grant, owner, associatedData: connectionRowOf(row.id) });
      if (next === grant) continue;
      await updateConnectionTokens(transaction, { id: row.id, grant: next });
      moved += 1;
    } catch (error) {
      notMoved(error, { serverId: row.serverId, record: "connection" });
    }
  }
  for (const row of await findTargetsOf(transaction)) {
    try {
      const { client } = connectionTargetOf(row);
      const next = oauth.reEncryptClientSecret({ client, tenantId });
      if (next === client) continue;
      await updateTargetClient(transaction, { serverId: row.serverId, client: next });
      moved += 1;
    } catch (error) {
      notMoved(error, { serverId: row.serverId, record: "target" });
    }
  }
  return moved;
}
