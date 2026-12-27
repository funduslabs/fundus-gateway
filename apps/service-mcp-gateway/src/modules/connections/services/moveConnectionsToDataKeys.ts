import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IOAuthConnectionClient } from "@fundusstack/server-sdk/secrets";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { withBackgroundTenantTransaction } from "../../../repositories/withBackgroundTenantTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { connectionRowOf } from "../../../services/connectionRowOf.ts";
import { connectionTargetOf } from "../../../services/connectionTargetOf.ts";
import { grantOf } from "../../../services/grantOf.ts";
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
 *
 * @param context - The application context with the OAuth connections client and the database.
 * @returns The number of connections and targets moved; zero without a previous key ring.
 */
export async function moveConnectionsToDataKeys(
  context: Pick<IApplicationContext, "oauthConnections" | "database" | "start" | "logger">,
): Promise<IResult<number, IRequestError>> {
  const connections = context.oauthConnections;
  if (connections === undefined || !connections.hasPreviousKeyRing) return ok(0);
  const tenants = await withConnectionKeyMoveTransaction(context, findConnectionTenants);
  let moved = 0;
  for (const tenantId of tenants) {
    // Before the transaction: the data key may be read with a connection of its own.
    const oauthRead = await connections.clientOf(tenantId);
    if (!oauthRead.isOk) return oauthRead;
    const oauth = oauthRead.value;
    const movedOfTenant = await withBackgroundTenantTransaction(context, {
      tenantId,
      work: (transaction) => moveTenant(context, { oauth, transaction }),
    });
    if (movedOfTenant.isOk) moved += movedOfTenant.value;
    else if (movedOfTenant.error.code !== "tenant_purging") return movedOfTenant;
  }
  return ok(moved);
}

/**
 * Moves the connections' grants of the transaction's tenant to the data key.
 *
 * @param context - The logger, for a grant that is not moved.
 * @param input - The tenant's OAuth connections client and the tenant transaction.
 * @returns How many grants changed.
 */
async function moveConnections(
  context: Pick<IApplicationContext, "logger">,
  input: { readonly oauth: IOAuthConnectionClient; readonly transaction: ITenantTransaction },
): Promise<number> {
  const { oauth, transaction } = input;
  const { tenantId } = transaction;
  let moved = 0;
  for (const row of await findConnectionsOf(transaction, { limit: TENANT_LIMIT })) {
    const grant = grantOf(row);
    const owner = { tenantId, principalId: row.principalId };
    const next = oauth.reEncryptGrant({ grant, owner, associatedData: connectionRowOf(row.id) });
    if (!next.isOk) {
      context.logger.warn("not moved to the data key", {
        serverId: row.serverId,
        record: "connection",
        reason: next.error.code,
      });
      continue;
    }
    if (next.value === grant) continue;
    await updateConnectionTokens(transaction, { id: row.id, grant: next.value });
    moved += 1;
  }
  return moved;
}

/**
 * Moves the client secrets of the transaction's tenant's targets to the data key.
 *
 * @param context - The logger, for a secret that is not moved.
 * @param input - The tenant's OAuth connections client and the tenant transaction.
 * @returns How many clients changed.
 */
async function moveTargets(
  context: Pick<IApplicationContext, "logger">,
  input: { readonly oauth: IOAuthConnectionClient; readonly transaction: ITenantTransaction },
): Promise<number> {
  const { oauth, transaction } = input;
  const { tenantId } = transaction;
  let moved = 0;
  for (const row of await findTargetsOf(transaction)) {
    const { client } = connectionTargetOf(row);
    const reEncrypted = oauth.reEncryptClientSecret({ client, tenantId });
    const next = reEncrypted.isOk
      ? ok(reEncrypted.value === client ? undefined : reEncrypted.value)
      : reEncrypted;
    if (!next.isOk) {
      context.logger.warn("not moved to the data key", {
        serverId: row.serverId,
        record: "target",
        reason: next.error.code,
      });
      continue;
    }
    if (next.value === undefined) continue;
    await updateTargetClient(transaction, { serverId: row.serverId, client: next.value });
    moved += 1;
  }
  return moved;
}

/**
 * Moves the rows of the transaction's tenant, the connections first.
 *
 * @param context - The logger.
 * @param input - The tenant's OAuth connections client and the tenant transaction.
 * @returns How many rows changed.
 */
async function moveTenant(
  context: Pick<IApplicationContext, "logger">,
  input: { readonly oauth: IOAuthConnectionClient; readonly transaction: ITenantTransaction },
): Promise<IResult<number, IRequestError>> {
  const connections = await moveConnections(context, input);
  const targets = await moveTargets(context, input);
  return ok(connections + targets);
}
