import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IOutboxTransaction } from "@fundusstack/server-sdk/events";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IUpstreamTool } from "@fundusstack/mcp-gateway-upstream";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withTenantTransaction } from "../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "./gatewayOutbox.ts";
import { outboxTransactionOf } from "../repositories/outboxTransactionOf.ts";
import type { IServerRow } from "../interfaces/IServerRow.ts";
import { findServer } from "../repositories/findServer.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { creationUpdatesOf } from "./creationUpdatesOf.ts";
import { discoverTools } from "./discoverTools.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";
import { requireTenantPermission } from "./requireTenantPermission.ts";
import { storeDiscoveredTools } from "./storeDiscoveredTools.ts";

/** Why a server waiting for its registrant's connection gets an approval request. */
const ACCOUNT_CONNECTED = "The registering person connected their account.";

/** Whether a server waits for this principal, who registered it, to connect their account. */
function waitsFor(row: IServerRow, principalId: string): boolean {
  return (
    row.status === "discovery_pending" &&
    row.discoveryNextStep === "connect_account" &&
    row.registeredById === principalId
  );
}

/**
 * Queues the relationships of the discovered tools of a server that exists in SpiceDB already.
 *
 * @param outbox - The transaction's outbox.
 * @param input - The tenant, the server and the stored tools' IDs.
 * @returns The IDs of the queued relationship messages.
 */
function queueToolRelationships(
  outbox: IOutboxTransaction,
  input: { readonly tenantId: string; readonly serverId: string; readonly toolIds: readonly string[] },
) {
  const { tenantId, serverId } = input;
  return queueRelationshipChanges(outbox, {
    tenantId,
    serverId,
    writes: creationUpdatesOf({ tenantId, serverId, shouldCreateServer: false, toolIds: input.toolIds }),
    removedToolIds: [],
    isServerRemoved: false,
    isApprovalWithdrawn: false,
  });
}

/**
 * If the server still waits for the caller at the same URL: stores the
 * discovered tools, so the server becomes `pending_approval` with an
 * approval request and its definition checks start, emits
 * `mcp-gateway.server.updated` and queues the relationships of its tools.
 * The list says nothing about a server that changed meanwhile.
 *
 * @param context - The request context of the person who connected their account.
 * @param input - The server's ID, the URL it was discovered at, and the discovered tools.
 * @returns The IDs of the queued relationship messages, none for a server that changed, or the error of a write.
 */
function storeDiscovery(
  context: IRequestContext,
  input: { readonly serverId: string; readonly url: string; readonly tools: readonly IUpstreamTool[] },
) {
  const { serverId } = input;
  const { caller } = context;
  const actor = { type: caller.principal.type, id: caller.principal.id };
  return withTenantTransaction(context, async (transaction) => {
    const locked = await findServer(transaction, { serverId, shouldLock: true });
    if (locked === undefined || !waitsFor(locked, caller.principal.id) || locked.url !== input.url) {
      return ok([]);
    }
    const stored = await storeDiscoveredTools(transaction, {
      row: locked,
      tools: input.tools,
      requester: actor,
      reason: ACCOUNT_CONNECTED,
      intervalMs: context.config.definitionChecks.interval,
    });
    if (!stored.isOk) return stored;
    const { toolIds } = stored.value;
    const outbox = outboxTransactionOf(transaction);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.server.updated",
      actor,
      data: { serverId, changedFields: ["status", "discoveredAt"] },
    });
    if (!emitted.isOk) return emitted;
    return ok(await queueToolRelationships(outbox, { tenantId: caller.tenantId, serverId, toolIds }));
  });
}

/**
 * Runs the pending discovery of a server once the person who registered it
 * connected their account: its tools are listed with that
 * person's token before anything is written, only at the URL the token was
 * made for, then, if the server still
 * waits at the same URL, they are stored, the server becomes
 * `pending_approval` with an approval request and its definition checks
 * start, with `mcp-gateway.server.updated`. Nothing happens for a server
 * that does not wait for the caller. A discovery that fails is its error
 * (`422` as at registration); the server keeps waiting.
 *
 * @param context - The request context of the person who connected their account.
 * @param input - The server's ID, the URL the token was made for, and the headers that carry the person's token.
 * @returns Ok whether or not the server was discovered, or the error of a discovery or a write that failed.
 */
export async function discoverConnectedServer(
  context: IRequestContext,
  input: {
    readonly serverId: string;
    readonly url: string;
    readonly credentialHeaders: Readonly<Record<string, string>>;
  },
): Promise<IResult<void, IRequestError>> {
  const { serverId } = input;
  const principalId = context.caller.principal.id;
  const found = await withTenantTransaction(context, async (transaction) =>
    ok(await findServer(transaction, { serverId })),
  );
  if (!found.isOk) return found;
  const current = found.value;
  // The token was made for this URL; it never goes to another one.
  if (current === undefined || !waitsFor(current, principalId) || current.url !== input.url) {
    return ok(undefined);
  }
  const discovered = await discoverTools(context, {
    url: current.url,
    credentialMode: current.credentialMode,
    credentialHeaders: input.credentialHeaders,
  });
  if (!discovered.isOk) return discovered;
  const discovery = discovered.value;
  if (discovery.kind !== "discovered") return ok(undefined);
  // The discovery may take long; a permission revoked meanwhile must not let its result through.
  const stillPermitted = await requireTenantPermission(context, PERMISSIONS.connectAccounts);
  if (!stillPermitted.isOk) return stillPermitted;
  const queued = await storeDiscovery(context, { serverId, url: current.url, tools: discovery.tools });
  if (!queued.isOk) return queued;
  await applyRelationships(context, queued.value);
  return ok(undefined);
}
