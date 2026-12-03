import { eventPrefix } from "@funduslabs/mcp-gateway-contracts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";
import { findServer } from "../repositories/findServer.ts";
import type { credentialModes } from "../serverConstants.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { creationUpdatesOf } from "./creationUpdatesOf.ts";
import { discoverTools } from "./discoverTools.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";
import { storeDiscoveredTools } from "./storeDiscoveredTools.ts";

/** Why a server waiting for its registrant's connection gets an approval request. */
const ACCOUNT_CONNECTED = "The registering person connected their account.";

/** Whether a server waits for this principal, who registered it, to connect their account. */
function waitsFor(row: ServerRow, principalId: string): boolean {
  return (
    row.status === "discovery_pending" &&
    row.discoveryNextStep === "connect_account" &&
    row.registeredById === principalId
  );
}

/**
 * Runs the pending discovery of a server once the person who registered it
 * connected their account (ADR 0025 §8): its tools are listed with that
 * person's token before anything is written, only at the URL the token was
 * made for, then, if the server still
 * waits at the same URL, they are stored, the server becomes
 * `pending_approval` with an approval request and its definition checks
 * start, with `mcp_gateway.server_updated`. Nothing happens for a server
 * that does not wait for the caller. A discovery that fails throws (`422`
 * as at registration); the server keeps waiting.
 */
export async function discoverConnectedServer(
  context: RequestContext,
  input: {
    readonly serverId: string;
    readonly url: string;
    readonly credentialHeaders: Readonly<Record<string, string>>;
  },
): Promise<void> {
  const { serverId } = input;
  const principalId = context.caller.principal.id;
  const current = await withTenantTransaction(context, (transaction) =>
    findServer(transaction, { serverId }),
  );
  // The token was made for this URL; it never goes to another one.
  if (current === undefined || !waitsFor(current, principalId) || current.url !== input.url) return;
  const discovery = await discoverTools(context, {
    url: current.url,
    credentialMode: current.credentialMode as (typeof credentialModes)[number],
    credentialHeaders: input.credentialHeaders,
  });
  if (discovery.kind !== "discovered") return;
  const { caller } = context;
  const actor = { type: caller.principal.type, id: principalId };
  const messageIds = await withTenantTransaction(context, async (transaction) => {
    const locked = await findServer(transaction, { serverId, lock: true });
    // The list says nothing about a server that changed meanwhile.
    if (locked === undefined || !waitsFor(locked, principalId) || locked.url !== current.url) return [];
    const { toolIds } = await storeDiscoveredTools(transaction, {
      row: locked,
      tools: discovery.tools,
      requester: actor,
      reason: ACCOUNT_CONNECTED,
      intervalMs: context.config.definitionChecks.interval,
    });
    const outbox = outboxTransactionOf(transaction);
    await gatewayOutbox.emitEvent(outbox, {
      type: `${eventPrefix}.server_updated`,
      actor,
      data: { serverId, changedFields: ["status", "discoveredAt"] },
    });
    return queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: creationUpdatesOf({ tenantId: caller.tenantId, serverId, withServer: false, toolIds }),
      removedToolIds: [],
      serverRemoved: false,
      approvalWithdrawn: false,
    });
  });
  await applyRelationships(context, messageIds);
}
