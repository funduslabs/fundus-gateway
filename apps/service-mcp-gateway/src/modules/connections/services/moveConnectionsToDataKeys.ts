import { attemptSync, err, type IResult, isFundusError, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { GatewayOAuthClient } from "../../../shared/secrets/interfaces/GatewayOAuthClient.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { withBackgroundTenantTransaction } from "../../../shared/database/withBackgroundTenantTransaction.ts";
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
import { requestErrorOf } from "../../../shared/results/requestErrorOf.ts";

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
): Promise<IResult<number, RequestError>> {
  const connections = context.oauthConnections;
  if (connections === undefined || !connections.hasPreviousKeyRing) return ok(0);
  const tenants = await withConnectionKeyMoveTransaction(context, findConnectionTenants);
  let moved = 0;
  for (const tenantId of tenants) {
    // Before the transaction: the data key may be read with a connection of its own.
    const oauth = await connections.clientOf(tenantId);
    const movedOfTenant = await withBackgroundTenantTransaction(context, {
      tenantId,
      work: (transaction) => moveTenant(context, { oauth, transaction }),
    });
    if (movedOfTenant.isOk) moved += movedOfTenant.value;
    else if (movedOfTenant.error.code !== "tenant_purging") return movedOfTenant;
  }
  return ok(moved);
}

/** Moves the rows of the transaction's tenant; returns how many changed. */
async function moveTenant(
  context: Pick<ApplicationContext, "logger">,
  input: { readonly oauth: GatewayOAuthClient; readonly transaction: TenantTransaction },
): Promise<IResult<number, RequestError>> {
  const { oauth, transaction } = input;
  const { tenantId } = transaction;
  let moved = 0;
  for (const row of await findConnectionsOf(transaction, { limit: TENANT_LIMIT })) {
    const grant = grantOf(row);
    const owner = { tenantId, principalId: row.principalId };
    const next = attemptSync(() =>
      oauth.reEncryptGrant({ grant, owner, associatedData: connectionRowOf(row.id) }),
    );
    if (!next.isOk) {
      if (!isFundusError(next.error)) return err(requestErrorOf(next.error));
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
  for (const row of await findTargetsOf(transaction)) {
    const next = attemptSync(() => {
      const { client } = connectionTargetOf(row);
      const reEncrypted = oauth.reEncryptClientSecret({ client, tenantId });
      return reEncrypted === client ? undefined : reEncrypted;
    });
    if (!next.isOk) {
      if (!isFundusError(next.error)) return err(requestErrorOf(next.error));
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
  return ok(moved);
}
