import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IUpstreamTool } from "../../../interfaces/IUpstreamTool.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withBackgroundTenantTransaction } from "../../../repositories/withBackgroundTenantTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import type { IDefinitionCheckClaim } from "../interfaces/IDefinitionCheckClaim.ts";
import type { IPersonalCredentialHeadersOf } from "../../../interfaces/IPersonalCredentialHeadersOf.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { holdsDefinitionCheck } from "../repositories/holdsDefinitionCheck.ts";
import { scheduleDefinitionCheck } from "../../../repositories/scheduleDefinitionCheck.ts";
import { followToolDefinitions } from "./followToolDefinitions.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";
import { definitionCheckToolsOf } from "./definitionCheckToolsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";

/** The statuses whose servers are checked: approved ones, and blocked ones, so an unblocked server is current. */
const CHECKED_STATUSES: readonly string[] = ["approved", "blocked"];

/**
 * One definition check of a server this replica claimed: a
 * fresh `tools/list` of every page, nothing cached, timed per server
 * (`measureUpstream`), within
 * `upstream.discoveryTimeout`, over a connection of the server's tenant and
 * with its configured credential, resolved for this check and released
 * after it,
 * or, for `oauth_per_person`, the connection of the person who registered it
 * while they have one,
 * then, in one transaction of that tenant with the server locked, the
 * changes `followToolDefinitions` makes, the time of the check and the
 * next one. Nothing is applied or rescheduled once another claim or a new
 * URL took the check over (its lease token changed), so a late list never
 * overwrites a newer one. A server that is not approved or blocked, whose URL changed
 * meanwhile or whose list fails is only scheduled again; a failure leaves
 * the time of the last successful check as it was, which the proxy reads. The
 * relationship changes are applied right after the commit.
 *
 * @param context - The application, with its configuration, upstream client and outbox dispatcher.
 * @param claim - The claimed check: the tenant's and server's IDs and the lease token.
 * @param personalCredentialHeadersOf - Gives the registrant's connection for `oauth_per_person`; without it, none.
 * @returns Nothing once the check is done or rescheduled, or the error of a transaction or of following the tools.
 */
export async function checkServerDefinitions(
  context: IApplicationContext,
  claim: IDefinitionCheckClaim,
  personalCredentialHeadersOf?: IPersonalCredentialHeadersOf,
): Promise<IResult<void, IRequestError>> {
  const { tenantId, serverId } = claim;
  const found = await withBackgroundTenantTransaction(context, {
    tenantId,
    work: async (transaction) => ok(await findServer(transaction, { serverId })),
  });
  if (!found.isOk) return found;
  const server = found.value;
  if (server === undefined) return ok(undefined);
  if (!CHECKED_STATUSES.includes(server.status)) return rescheduleCheck(context, claim);
  const listing = await definitionCheckToolsOf(context, { server, personalCredentialHeadersOf });
  if (!listing.isOk) {
    context.logger.warn("definition check failed", {
      tenantId,
      serverId,
      ...errorFieldsOf(listing.error.cause ?? listing.error),
    });
    return rescheduleCheck(context, claim);
  }
  const queued = await withBackgroundTenantTransaction(context, {
    tenantId,
    work: (transaction) => followListedTools(transaction, context, { claim, server, listed: listing.value }),
  });
  if (!queued.isOk) return queued;
  const messageIds = queued.value;
  if (messageIds.length === 0) return ok(undefined);
  const { isApplied } = await context.outboxDispatcher.applyQueuedRelationships({ tenantId, messageIds });
  if (!isApplied)
    context.logger.warn("tool relationships left to the outbox dispatcher", { tenantId, serverId });
  return ok(undefined);
}

/**
 * Applies a listing with the server locked, while the claim still holds the check: the changes
 * `followToolDefinitions` makes, the time of the check and the next one.
 *
 * @param transaction - The tenant transaction to write in.
 * @param context - The application, with the definition check interval.
 * @param input - The claim, the server as it was listed and the listed tools.
 * @returns The IDs of the queued relationship messages (none when nothing was applied), or the error of following.
 */
async function followListedTools(
  transaction: ITenantTransaction,
  context: IApplicationContext,
  input: {
    readonly claim: IDefinitionCheckClaim;
    readonly server: IServerRow;
    readonly listed: readonly IUpstreamTool[];
  },
): Promise<IResult<string[], IRequestError>> {
  const { tenantId, serverId, leaseToken } = input.claim;
  const intervalMs = context.config.definitionChecks.interval;
  // The server first, then its schedule row, as every change of a server locks them.
  const locked = await findServer(transaction, { serverId, shouldLock: true });
  // A newer claim, or a new URL, owns the check now: this list may be older than what it stored.
  if (locked === undefined || !(await holdsDefinitionCheck(transaction, { serverId, leaseToken }))) {
    return ok([]);
  }
  // The list no longer says anything about a server that changed its URL or status meanwhile.
  if (locked.url !== input.server.url || !CHECKED_STATUSES.includes(locked.status)) {
    await scheduleDefinitionCheck(transaction, { serverId, intervalMs, leaseToken });
    return ok([]);
  }
  const outbox = outboxTransactionOf(transaction);
  const followed = await followToolDefinitions(transaction, { outbox, server: locked, tools: input.listed });
  if (!followed.isOk) return followed;
  await scheduleDefinitionCheck(transaction, { serverId, intervalMs, isChecked: true, leaseToken });
  return ok(
    await queueRelationshipChanges(outbox, {
      tenantId,
      serverId,
      writes: followed.value.writes,
      removedToolIds: followed.value.removedToolIds,
      isServerRemoved: false,
      isApprovalWithdrawn: false,
    }),
  );
}

/**
 * Schedules the next check of the server, only while the claim still holds the check: a newer claim or a new URL took
 * it over otherwise.
 *
 * @param context - The application, with the definition check interval.
 * @param claim - The claimed check.
 * @returns Nothing, or the error of the transaction.
 */
async function rescheduleCheck(
  context: IApplicationContext,
  claim: IDefinitionCheckClaim,
): Promise<IResult<void, IRequestError>> {
  const { tenantId, serverId, leaseToken } = claim;
  const intervalMs = context.config.definitionChecks.interval;
  const scheduled = await withBackgroundTenantTransaction(context, {
    tenantId,
    work: async (transaction) =>
      ok(await scheduleDefinitionCheck(transaction, { serverId, intervalMs, leaseToken })),
  });
  return scheduled.isOk ? ok(undefined) : scheduled;
}
