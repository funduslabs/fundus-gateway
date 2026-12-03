import { FundusError, isFundusError } from "@funduslabs/core";
import { withBackgroundTenantTransaction } from "../../../shared/database/withBackgroundTenantTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { measureUpstream } from "../../../shared/upstream/measureUpstream.ts";
import type { DefinitionCheckClaim } from "../interfaces/DefinitionCheckClaim.ts";
import type { CredentialHeaders } from "../interfaces/CredentialHeaders.ts";
import type { PersonalCredentialHeadersOf } from "../interfaces/PersonalCredentialHeadersOf.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";
import { serverCredentialOf } from "../mappers/serverCredentialOf.ts";
import { findServer } from "../repositories/findServer.ts";
import { holdsDefinitionCheck } from "../repositories/holdsDefinitionCheck.ts";
import { scheduleDefinitionCheck } from "../repositories/scheduleDefinitionCheck.ts";
import { echoesOf, repeatsCredential } from "../../../shared/secrets/credentialEchoes.ts";
import { assertStorableTools } from "./assertStorableTools.ts";
import { credentialHeadersOf } from "./credentialHeadersOf.ts";
import { followToolDefinitions } from "./followToolDefinitions.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";

/** The statuses whose servers are checked: approved ones, and blocked ones, so an unblocked server is current. */
const CHECKED_STATUSES: readonly string[] = ["approved", "blocked"];

/**
 * One definition check of a server this replica claimed (ADR 0013 §4): a
 * fresh `tools/list` of every page, nothing cached, timed per server
 * (`measureUpstream`), within
 * `upstream.discoveryTimeout`, over a connection of the server's tenant and
 * with its configured credential, resolved for this check and released
 * after it (ADR 0019 §5, ADR 0029 §3),
 * or, for `oauth_per_person`, the connection of the person who registered it
 * while they have one (ADR 0025 §9),
 * then, in one transaction of that tenant with the server locked, the
 * changes `followToolDefinitions` makes, the time of the check and the
 * next one. Nothing is applied or rescheduled once another claim or a new
 * URL took the check over (its lease token changed), so a late list never
 * overwrites a newer one. A server that is not approved or blocked, whose URL changed
 * meanwhile or whose list fails is only scheduled again; a failure leaves
 * the time of the last successful check as it was, which the proxy reads
 * (ADR 0002 §4.4). The
 * relationship changes are applied right after the commit.
 */
export async function checkServerDefinitions(
  context: ApplicationContext,
  claim: DefinitionCheckClaim,
  personalCredentialHeadersOf?: PersonalCredentialHeadersOf,
): Promise<void> {
  const { tenantId, serverId, leaseToken } = claim;
  const intervalMs = context.config.definitionChecks.interval;
  // Only while this claim still holds the check: a newer claim or a new URL took it over otherwise.
  const reschedule = async (): Promise<void> => {
    await withBackgroundTenantTransaction(context, {
      tenantId,
      work: (transaction) => scheduleDefinitionCheck(transaction, { serverId, intervalMs, leaseToken }),
    });
  };
  const server = await withBackgroundTenantTransaction(context, {
    tenantId,
    work: (transaction) => findServer(transaction, { serverId }),
  });
  if (server === undefined) return;
  if (!CHECKED_STATUSES.includes(server.status)) return reschedule();
  let tools;
  let credential: CredentialHeaders | undefined;
  try {
    const signal = AbortSignal.timeout(context.config.upstream.discoveryTimeout);
    credential = await checkHeadersOf(context, { server, signal, personalCredentialHeadersOf });
    const headers = credential?.headers;
    tools = await measureUpstream(context.telemetry, { serverId, method: "tools/list" }, () =>
      context.upstream.listTools(
        { url: server.url, connectionScope: tenantId },
        { signal, ...(headers === undefined ? {} : { headers }) },
      ),
    );
    assertStorableTools(tools);
    // A list that repeats the credential is never stored: approvers and the catalog read the definitions.
    if (repeatsCredential(tools, echoesOf(headers ?? {}))) {
      throw new FundusError("credential_echoed", "The tool list repeated the credential.");
    }
  } catch (error) {
    context.logger.warn("definition check failed", {
      tenantId,
      serverId,
      reason: isFundusError(error) ? error.code : error instanceof Error ? error.message : String(error),
    });
    return reschedule();
  } finally {
    // A dynamic secret lives only as long as the listing (ADR 0029 §3).
    await credential?.release();
  }
  const listed = tools;
  const messageIds = await withBackgroundTenantTransaction(context, {
    tenantId,
    work: async (transaction) => {
      // The server first, then its schedule row, as every change of a server locks them.
      const locked = await findServer(transaction, { serverId, lock: true });
      // A newer claim, or a new URL, owns the check now: this list may be older than what it stored.
      if (locked === undefined || !(await holdsDefinitionCheck(transaction, { serverId, leaseToken }))) {
        return [];
      }
      // The list no longer says anything about a server that changed its URL or status meanwhile.
      if (locked.url !== server.url || !CHECKED_STATUSES.includes(locked.status)) {
        await scheduleDefinitionCheck(transaction, { serverId, intervalMs, leaseToken });
        return [];
      }
      const outbox = outboxTransactionOf(transaction);
      const followed = await followToolDefinitions(transaction, { outbox, server: locked, tools: listed });
      await scheduleDefinitionCheck(transaction, { serverId, intervalMs, checked: true, leaseToken });
      return queueRelationshipChanges(outbox, {
        tenantId,
        serverId,
        writes: followed.writes,
        removedToolIds: followed.removedToolIds,
        serverRemoved: false,
        approvalWithdrawn: false,
      });
    },
  });
  if (messageIds.length === 0) return;
  const { applied } = await context.outboxDispatcher.applyQueuedRelationships({ tenantId, messageIds });
  if (!applied)
    context.logger.warn("tool relationships left to the outbox dispatcher", { tenantId, serverId });
}

/** The credential of a check, to release after it: the configured one, the registrant's connection, or none. */
async function checkHeadersOf(
  context: ApplicationContext,
  input: {
    readonly server: ServerRow;
    readonly signal: AbortSignal;
    readonly personalCredentialHeadersOf: PersonalCredentialHeadersOf | undefined;
  },
): Promise<CredentialHeaders | undefined> {
  const { server, signal } = input;
  if (server.credentialMode === "oauth_per_person") {
    const headers = await input.personalCredentialHeadersOf?.(context, {
      tenantId: server.tenantId,
      principalId: server.registeredById,
      server: { id: server.id, url: server.url, configuredAt: server.credentialUpdatedAt },
      signal,
    });
    return headers === undefined ? undefined : { headers, release: async () => {} };
  }
  const credential = serverCredentialOf(server);
  return credential === undefined
    ? undefined
    : credentialHeadersOf(context, {
        tenantId: server.tenantId,
        mode: server.credentialMode,
        credential,
        signal,
      });
}
