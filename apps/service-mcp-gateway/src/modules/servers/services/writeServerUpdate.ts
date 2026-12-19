import { err, type IResult, ok } from "@fundusstack/core";
import { checkIfMatch, computeEtag, type RequestError } from "@fundusstack/server";
import type { z } from "zod";
import { notFoundError } from "../../../errors/notFoundError.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { openApproval } from "../../../services/openApproval.ts";
import { withdrawOpenApproval } from "../../../services/withdrawOpenApproval.ts";
import type { IDiscovery } from "../../../interfaces/IDiscovery.ts";
import type { IServerChanges } from "../../../interfaces/IServerChanges.ts";
import { serverCredentialOf } from "../../../services/serverCredentialOf.ts";
import { serverResourceOf } from "./serverResourceOf.ts";
import { deleteTools } from "../repositories/deleteTools.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { findServerTools } from "../../../repositories/findServerTools.ts";
import { insertTools } from "../../../repositories/insertTools.ts";
import { scheduleDefinitionCheck } from "../../../repositories/scheduleDefinitionCheck.ts";
import { updateServerCredentialRow } from "../repositories/updateServerCredentialRow.ts";
import { updateServerRow } from "../../../repositories/updateServerRow.ts";
import { updateToolDefinition } from "../repositories/updateToolDefinition.ts";
import type { serversUpdateDocumentSchema } from "../schemas/serversUpdateDocumentSchema.ts";
import { serverApprovalPolicy } from "../../../constants/serverApprovalPolicy.ts";
import { approvalSnapshotOf } from "../../../services/approvalSnapshotOf.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { creationUpdatesOf } from "../../../services/creationUpdatesOf.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";
import { requestedChangesOf } from "./requestedChangesOf.ts";
import { toolSnapshotChangesOf } from "./toolSnapshotChangesOf.ts";

import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";

/** The status, next step and discovery time a new discovery gives a server. */
function discoveredStateOf(discovery: IDiscovery): IServerChanges {
  return discovery.kind === "discovered"
    ? { status: "pending_approval", discoveryNextStep: null, discoveredAt: new Date() }
    : { status: "discovery_pending", discoveryNextStep: discovery.nextStep, discoveredAt: null };
}

/** Why an open approval request of a server is withdrawn when its URL changes. */
const URL_CHANGED = "The server's URL changed.";

/**
 * The writes of `updateServer` in the transaction that holds the server
 * locked: the request checked again against the locked row (`412`), then
 * for a new URL the tools of the new snapshot, the next definition check,
 * the removed credential and its event, the withdrawn and the new approval
 * request; the changed row, `mcp-gateway.server.updated` and the queued
 * relationship changes. Returns the row and the ids of the queued messages.
 *
 * @param context - The request, with the caller who is the events' actor.
 * @param transaction - The tenant transaction to lock the server and write in.
 * @param input - The server's ID, `If-Match`, the attributes, the row read before with its changes, and the discovery.
 * @returns The written row and the queued message IDs, or the `404`, `412` or write error.
 */
export async function writeServerUpdate(
  context: IRequestContext,
  transaction: ITenantTransaction,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly attributes: z.output<typeof serversUpdateDocumentSchema>["data"]["attributes"];
    readonly current: IServerRow;
    readonly requested: ReturnType<typeof requestedChangesOf>;
    readonly discovery: IDiscovery | undefined;
  },
): Promise<IResult<{ readonly row: IServerRow; readonly messageIds: readonly string[] }, RequestError>> {
  const { serverId, current, requested, discovery } = input;
  const { caller } = context;
  const notFound = notFoundError("The server");
  const locked = await findServer(transaction, { serverId, shouldLock: true });
  if (locked === undefined) return err(notFound);
  // Another change committed while the tools were discovered: this one is based on an old version.
  const stillMatches = checkIfMatch({
    ifMatch: input.ifMatch,
    currentEtag: computeEtag(serverResourceOf(locked)),
  });
  if (!stillMatches.isOk) return stillMatches;
  // `If-Match: *` matches any version, so the changes are taken again from the locked row.
  const locking = requestedChangesOf(locked, input.attributes);
  if (
    locking.changes.url !== requested.changes.url ||
    (discovery !== undefined && locked.url !== current.url)
  ) {
    // The URL changed meanwhile: the discovery (or its absence) no longer fits this request.
    return err({
      code: "precondition_failed",
      detail: "The server changed while its tools were discovered.",
    });
  }
  if (locking.changedFields.length === 0) return ok({ row: locked, messageIds: [] });
  const snapshot =
    discovery === undefined
      ? undefined
      : toolSnapshotChangesOf(
          locked,
          await findServerTools(transaction, serverId),
          discovery.kind === "discovered" ? discovery.tools : [],
        );
  const actor = { type: caller.principal.type, id: caller.principal.id };
  if (snapshot !== undefined) {
    // The new server request covers every tool; what was asked for a single tool no longer applies.
    for (const tool of [...snapshot.removed, ...snapshot.kept]) {
      const withdrawn = await withdrawOpenApproval(transaction, {
        subjectType: "tools",
        subjectId: tool.id,
        actor,
        reason: URL_CHANGED,
      });
      if (!withdrawn.isOk) return withdrawn;
    }
    await deleteTools(
      transaction,
      snapshot.removed.map((tool) => tool.id),
    );
    for (const tool of snapshot.kept) {
      await updateToolDefinition(transaction, { ...tool, status: "pending_approval" });
    }
    await insertTools(transaction, snapshot.added);
  }
  if (discovery !== undefined) {
    // A new URL takes the check over from any claim in flight, whose list is of the old URL.
    await scheduleDefinitionCheck(transaction, {
      serverId,
      intervalMs: context.config.definitionChecks.interval,
      isChecked: discovery.kind === "discovered",
    });
  }
  if (discovery !== undefined) {
    // Also without a credential: the configuration's `ETag` changes, so one read for the old URL cannot set a credential for the new one.
    const cleared = await updateServerCredentialRow(transaction, { serverId, credential: null });
    if (!cleared.isOk) return cleared;
  }
  if (discovery !== undefined && serverCredentialOf(locked) !== undefined) {
    const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: "mcp-gateway.server.credentials_changed",
      actor,
      data: { serverId, credentialKind: "none" },
    });
    if (!emitted.isOk) return emitted;
  }
  const rowWritten = await updateServerRow(transaction, {
    serverId,
    changes: { ...locking.changes, ...(discovery === undefined ? {} : discoveredStateOf(discovery)) },
  });
  if (!rowWritten.isOk) return rowWritten;
  const row = rowWritten.value;
  if (discovery !== undefined) {
    // What an open request asked to approve no longer exists; the new snapshot needs its own.
    const withdrawn = await withdrawOpenApproval(transaction, {
      subjectType: "servers",
      subjectId: serverId,
      actor,
      reason: URL_CHANGED,
    });
    if (!withdrawn.isOk) return withdrawn;
    if (discovery.kind === "discovered") {
      const opened = await openApproval(transaction, {
        subjectType: "servers",
        subjectId: serverId,
        requester: actor,
        reason: URL_CHANGED,
        policy: serverApprovalPolicy,
        ...approvalSnapshotOf(row, await findServerTools(transaction, serverId)),
      });
      if (!opened.isOk) return opened;
    }
  }
  const outbox = outboxTransactionOf(transaction);
  const emitted2 = await gatewayOutbox.emitEvent(outbox, {
    type: "mcp-gateway.server.updated",
    actor,
    data: { serverId, changedFields: [...locking.changedFields] },
  });
  if (!emitted2.isOk) return emitted2;
  const messageIds = await queueRelationshipChanges(outbox, {
    tenantId: caller.tenantId,
    serverId,
    writes: [
      ...creationUpdatesOf({
        tenantId: caller.tenantId,
        serverId,
        shouldCreateServer: false,
        toolIds: snapshot?.added.map((tool) => tool.id) ?? [],
      }),
      // A tool listed again has a new definition: its approval goes with the server's.
      ...approvalUpdatesOf({
        tenantId: caller.tenantId,
        toolIds: snapshot?.kept.map((tool) => tool.id) ?? [],
        shouldWithdraw: true,
      }),
    ],
    removedToolIds: snapshot?.removed.map((tool) => tool.id) ?? [],
    isServerRemoved: false,
    isApprovalWithdrawn: discovery !== undefined,
  });
  return ok({ row, messageIds });
}
