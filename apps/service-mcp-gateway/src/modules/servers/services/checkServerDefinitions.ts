import { err, type IResult, ok } from "@fundusstack/core";
import type { IUpstreamTool } from "@fundusstack/mcp-gateway-upstream";
import type { RequestError } from "@fundusstack/server";
import { withBackgroundTenantTransaction } from "../../../repositories/withBackgroundTenantTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { measureUpstream } from "../../../services/measureUpstream.ts";
import { requestErrorOfUpstream } from "../../../errors/requestErrorOfUpstream.ts";
import type { IDefinitionCheckClaim } from "../interfaces/IDefinitionCheckClaim.ts";
import type { ICredentialHeaders } from "../../../interfaces/ICredentialHeaders.ts";
import type { IPersonalCredentialHeadersOf } from "../../../interfaces/IPersonalCredentialHeadersOf.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { serverCredentialOf } from "../../../services/serverCredentialOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { holdsDefinitionCheck } from "../repositories/holdsDefinitionCheck.ts";
import { scheduleDefinitionCheck } from "../../../repositories/scheduleDefinitionCheck.ts";
import { echoesOf } from "../../../services/echoesOf.ts";
import { repeatsCredential } from "../../../services/repeatsCredential.ts";
import { assertStorableTools } from "../../../services/assertStorableTools.ts";
import { credentialHeadersOf } from "../../../services/credentialHeadersOf.ts";
import { followToolDefinitions } from "./followToolDefinitions.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";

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
): Promise<IResult<void, RequestError>> {
  const { tenantId, serverId, leaseToken } = claim;
  const intervalMs = context.config.definitionChecks.interval;
  // Only while this claim still holds the check: a newer claim or a new URL took it over otherwise.
  const reschedule = (): Promise<IResult<void, RequestError>> =>
    withBackgroundTenantTransaction(context, {
      tenantId,
      work: async (transaction) =>
        ok(await scheduleDefinitionCheck(transaction, { serverId, intervalMs, leaseToken })),
    }).then((result) => (result.isOk ? ok(undefined) : result));
  const found = await withBackgroundTenantTransaction(context, {
    tenantId,
    work: async (transaction) => ok(await findServer(transaction, { serverId })),
  });
  if (!found.isOk) return found;
  const server = found.value;
  if (server === undefined) return ok(undefined);
  if (!CHECKED_STATUSES.includes(server.status)) return reschedule();
  const listing = await listedToolsOf(context, { server, personalCredentialHeadersOf });
  if (!listing.isOk) {
    context.logger.warn("definition check failed", {
      tenantId,
      serverId,
      ...errorFieldsOf(listing.error.cause ?? listing.error),
    });
    return reschedule();
  }
  const listed = listing.value;
  const queued = await withBackgroundTenantTransaction(context, {
    tenantId,
    work: async (transaction): Promise<IResult<string[], RequestError>> => {
      // The server first, then its schedule row, as every change of a server locks them.
      const locked = await findServer(transaction, { serverId, shouldLock: true });
      // A newer claim, or a new URL, owns the check now: this list may be older than what it stored.
      if (locked === undefined || !(await holdsDefinitionCheck(transaction, { serverId, leaseToken }))) {
        return ok([]);
      }
      // The list no longer says anything about a server that changed its URL or status meanwhile.
      if (locked.url !== server.url || !CHECKED_STATUSES.includes(locked.status)) {
        await scheduleDefinitionCheck(transaction, { serverId, intervalMs, leaseToken });
        return ok([]);
      }
      const outbox = outboxTransactionOf(transaction);
      const followed = await followToolDefinitions(transaction, { outbox, server: locked, tools: listed });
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
    },
  });
  if (!queued.isOk) return queued;
  const messageIds = queued.value;
  if (messageIds.length === 0) return ok(undefined);
  const { applied } = await context.outboxDispatcher.applyQueuedRelationships({ tenantId, messageIds });
  if (!applied)
    context.logger.warn("tool relationships left to the outbox dispatcher", { tenantId, serverId });
  return ok(undefined);
}

/**
 * The tools a check lists, with the credential of `checkHeadersOf`, which
 * is released after the listing: a list the gateway cannot store, or that
 * repeats the credential, is a failure like one that was not answered.
 */
async function listedToolsOf(
  context: IApplicationContext,
  input: {
    readonly server: IServerRow;
    readonly personalCredentialHeadersOf: IPersonalCredentialHeadersOf | undefined;
  },
): Promise<IResult<readonly IUpstreamTool[], RequestError>> {
  const { server } = input;
  const signal = AbortSignal.timeout(context.config.upstream.discoveryTimeout);
  const credential = await checkHeadersOf(context, { ...input, signal });
  if (!credential.isOk) return credential;
  const headers = credential.value?.headers;
  const listed = await measureUpstream(context.telemetry, { method: "tools/list" }, () =>
    context.upstream.listTools(
      { url: server.url, tenantId: server.tenantId },
      { signal, ...(headers === undefined ? {} : { headers }) },
    ),
  );
  // A dynamic secret lives only as long as the listing.
  await credential.value?.release();
  if (!listed.isOk) return err(requestErrorOfUpstream(listed.error));
  const tools = listed.value;
  const storable = assertStorableTools(tools);
  if (!storable.isOk) return storable;
  // A list that repeats the credential is never stored: approvers and the catalog read the definitions.
  if (repeatsCredential(tools, echoesOf(headers ?? {}))) {
    return err({ code: "credential_echoed", detail: "The tool list repeated the credential." });
  }
  return ok(tools);
}

/** The credential of a check, to release after it: the configured one, the registrant's connection, or none. */
async function checkHeadersOf(
  context: IApplicationContext,
  input: {
    readonly server: IServerRow;
    readonly signal: AbortSignal;
    readonly personalCredentialHeadersOf: IPersonalCredentialHeadersOf | undefined;
  },
): Promise<IResult<ICredentialHeaders | undefined, RequestError>> {
  const { server, signal } = input;
  if (server.credentialMode === "oauth_per_person") {
    const headers = await input.personalCredentialHeadersOf?.(context, {
      tenantId: server.tenantId,
      principalId: server.registeredById,
      server: { id: server.id, url: server.url, configuredAt: server.credentialUpdatedAt },
      signal,
    });
    if (headers === undefined || !headers.isOk) return headers ?? ok(undefined);
    return ok(headers.value === undefined ? undefined : { headers: headers.value, release: async () => {} });
  }
  const credential = serverCredentialOf(server);
  return credential === undefined
    ? ok(undefined)
    : credentialHeadersOf(context, {
        tenantId: server.tenantId,
        server,
        mode: server.credentialMode,
        credential,
        signal,
      });
}
