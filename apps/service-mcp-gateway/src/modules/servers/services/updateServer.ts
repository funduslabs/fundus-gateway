import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import {
  checkDocumentId,
  checkIfMatch,
  computeEtag,
  createResourceResult,
  type OperationResult,
  type RequestError,
} from "@fundusstack/server";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { openApproval } from "../../approvals/services/openApproval.ts";
import { withdrawOpenApproval } from "../../approvals/services/withdrawOpenApproval.ts";
import type { Discovery } from "../interfaces/Discovery.ts";
import type { ServerChanges } from "../interfaces/ServerChanges.ts";
import { serverCredentialOf } from "../mappers/serverCredentialOf.ts";
import { serverResourceOf } from "../mappers/serverResourceOf.ts";
import { deleteTools } from "../repositories/deleteTools.ts";
import { findServer } from "../repositories/findServer.ts";
import { findServerTools } from "../repositories/findServerTools.ts";
import { insertTools } from "../repositories/insertTools.ts";
import { scheduleDefinitionCheck } from "../repositories/scheduleDefinitionCheck.ts";
import { updateServerCredentialRow } from "../repositories/updateServerCredentialRow.ts";
import { updateServerRow } from "../repositories/updateServerRow.ts";
import { updateToolDefinition } from "../repositories/updateToolDefinition.ts";
import type { serversUpdateDocumentSchema } from "../schemas/serversUpdateDocumentSchema.ts";
import { serverApprovalPolicy } from "../serverApprovalPolicy.ts";
import type { credentialModes } from "../serverConstants.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { approvalSnapshotOf } from "./approvalSnapshotOf.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { changeObserveMode } from "./changeObserveMode.ts";
import { changeServerStatus } from "./changeServerStatus.ts";
import { creationUpdatesOf } from "./creationUpdatesOf.ts";
import { discoverTools } from "./discoverTools.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";
import { requestedChangesOf } from "./requestedChangesOf.ts";
import { toolSnapshotChangesOf } from "./toolSnapshotChangesOf.ts";

/** The status, next step and discovery time a new discovery gives a server. */
function discoveredStateOf(discovery: Discovery): ServerChanges {
  return discovery.kind === "discovered"
    ? { status: "pending_approval", discoveryNextStep: null, discoveredAt: new Date() }
    : { status: "discovery_pending", discoveryNextStep: discovery.nextStep, discoveredAt: null };
}

/** Why an open approval request of a server is withdrawn when its URL changes. */
const URL_CHANGED = "The server's URL changed.";

/**
 * `updateServer`: changes the name, description, owner or URL of a server
 * with `If-Match`, or its status alone (`changeServerStatus`). Needs
 * `mcp-gateway.use`, the operation's permission (`403`), and then
 * `mcp_gateway/server#manage`; a server that is missing, of another tenant
 * or not manageable by the caller is `404`. A new URL is a new definition: the tools are discovered again at it first (`422` as at
 * registration, without a credential), its credential configuration is
 * removed, since it was meant for the old URL's target system
 * (`mcp-gateway.server.credentials_changed`), the server goes back to `pending_approval` (or
 * `discovery_pending`) whatever its status was, its approval and that of
 * its tools are withdrawn in SpiceDB (the tools' in batches), an open approval request is
 * withdrawn and a new one opened for the new snapshot, the
 * stored tools follow the new list by name and wait for the server's
 * approval, which pins them again, and their own open requests are
 * withdrawn. Emits
 * `mcp-gateway.server.updated` with the changed attributes, nothing when
 * nothing changed.
 */
export async function updateServer(
  context: RequestContext,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly document: z.output<typeof serversUpdateDocumentSchema>;
  },
): Promise<IResult<OperationResult, RequestError>> {
  const used = await requireTenantPermission(context, permissions.use);
  if (!used.isOk) return used;
  const { serverId } = input;
  const sameId = checkDocumentId({ documentId: input.document.data.id, resourceId: serverId });
  if (!sameId.isOk) return sameId;
  const { status, reason, observed } = input.document.data.attributes;
  if (status !== undefined)
    return changeServerStatus(context, { serverId, ifMatch: input.ifMatch, status, reason });
  if (observed !== undefined) {
    return changeObserveMode(context, { serverId, ifMatch: input.ifMatch, observed });
  }
  const notFound = notFoundError("The server");
  const manages = await holdsObjectPermission(context, objectPermissions.serverManage, serverId);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(notFound);
  const found = await withTenantTransaction(context, async (transaction) => {
    const row = await findServer(transaction, { serverId });
    return row === undefined ? err(notFound) : ok(row);
  });
  if (!found.isOk) return found;
  const current = found.value;
  const matches = checkIfMatch({
    ifMatch: input.ifMatch,
    currentEtag: computeEtag(serverResourceOf(current)),
  });
  if (!matches.isOk) return matches;
  const requested = requestedChangesOf(current, input.document.data.attributes);
  if (requested.changedFields.length === 0) {
    return ok(createResourceResult({ status: 200, resource: serverResourceOf(current) }));
  }
  // The upstream server is asked before the transaction, which then only writes.
  // Never with the configured credential: it was configured for the old URL's target system.
  const discovered =
    requested.changes.url === undefined
      ? ok(undefined)
      : await discoverTools(context, {
          url: requested.changes.url,
          credentialMode: current.credentialMode as (typeof credentialModes)[number],
        });
  if (!discovered.isOk) return discovered;
  const discovery = discovered.value;
  // The discovery may take long; a permission revoked meanwhile must not let the change through.
  if (discovery !== undefined) {
    const stillManages = await holdsObjectPermission(context, objectPermissions.serverManage, serverId);
    if (!stillManages.isOk) return stillManages;
    if (!stillManages.value) return err(notFound);
  }
  const { caller } = context;
  const updated = await withTenantTransaction(context, async (transaction) => {
    const locked = await findServer(transaction, { serverId, lock: true });
    if (locked === undefined) return err(notFound);
    // Another change committed while the tools were discovered: this one is based on an old version.
    const stillMatches = checkIfMatch({
      ifMatch: input.ifMatch,
      currentEtag: computeEtag(serverResourceOf(locked)),
    });
    if (!stillMatches.isOk) return stillMatches;
    // `If-Match: *` matches any version, so the changes are taken again from the locked row.
    const locking = requestedChangesOf(locked, input.document.data.attributes);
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
        checked: discovery.kind === "discovered",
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
          withServer: false,
          toolIds: snapshot?.added.map((tool) => tool.id) ?? [],
        }),
        // A tool listed again has a new definition: its approval goes with the server's.
        ...approvalUpdatesOf({
          tenantId: caller.tenantId,
          toolIds: snapshot?.kept.map((tool) => tool.id) ?? [],
          withdraw: true,
        }),
      ],
      removedToolIds: snapshot?.removed.map((tool) => tool.id) ?? [],
      serverRemoved: false,
      approvalWithdrawn: discovery !== undefined,
    });
    return ok({ row, messageIds });
  });
  if (!updated.isOk) return updated;
  const { row, messageIds } = updated.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: serverResourceOf(row) }));
}
