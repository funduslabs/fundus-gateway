import { createId } from "@funduslabs/core";
import { eventPrefix, idPrefixes, permissions } from "@funduslabs/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@funduslabs/server";
import type { z } from "zod";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { isUniqueViolation } from "../../../shared/database/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { requireProvisionedGateway } from "../../gateway/index.ts";
import { serverResourceOf } from "../mappers/serverResourceOf.ts";
import { insertServer } from "../repositories/insertServer.ts";
import { insertTools } from "../repositories/insertTools.ts";
import { prefixInUse } from "../repositories/prefixInUse.ts";
import type { serversCreateDocumentSchema } from "../schemas/serversCreateDocumentSchema.ts";
import { serverPrefixTaken } from "../serverPrefixTaken.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { creationUpdatesOf } from "./creationUpdatesOf.ts";
import { discoverTools } from "./discoverTools.ts";
import { newToolsOf } from "./newToolsOf.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";

/**
 * `registerServer`: registers a remote MCP server and takes a first
 * snapshot of its tools. Needs `mcp_gateway.manage_servers` and the
 * tenant's provisioned gateway (`409` `gateway_not_provisioned`); the prefix
 * is unique per tenant (`409` `server_prefix_taken`). The tool discovery
 * runs before anything is written, outside the transaction: a server whose
 * URL the gateway may not call, or that does not list its tools, is not
 * registered (`422`), one that wants a credential it does not have yet is
 * registered as `discovery_pending`. In one tenant transaction the server,
 * its tools, `mcp_gateway.server_registered` and the creation of their
 * SpiceDB objects (ADR 0001 §2) are written; the new server is
 * `pending_approval` and nothing of it is available until it is approved
 * (FUN-69). After the commit the relationships are applied right away.
 */
export async function registerServer(
  context: RequestContext,
  document: z.output<typeof serversCreateDocumentSchema>,
): Promise<OperationResult> {
  await requireTenantPermission(context, permissions.manageServers);
  const { attributes } = document.data;
  const { caller } = context;
  // Checked before the upstream server is called; the insert checks the prefix again.
  await withTenantTransaction(context, async (transaction) => {
    await requireProvisionedGateway(transaction);
    if (await prefixInUse(transaction, attributes.prefix)) throw serverPrefixTaken();
  });
  const discovery = await discoverTools(context, attributes);
  // The discovery may take long; a permission revoked meanwhile must not let the registration through.
  await requireTenantPermission(context, permissions.manageServers);
  const serverId = createId(idPrefixes.server);
  const registered = await withTenantTransaction(context, async (transaction) => {
    const row = await insertServer(transaction, {
      id: serverId,
      name: attributes.name,
      description: attributes.description,
      url: attributes.url,
      prefix: attributes.prefix,
      ownerType: attributes.owner.type,
      ownerId: attributes.owner.id,
      credentialMode: attributes.credentialMode,
      status: discovery.kind === "discovered" ? "pending_approval" : "discovery_pending",
      discoveryNextStep: discovery.kind === "pending" ? discovery.nextStep : null,
      discoveredAt: discovery.kind === "discovered" ? new Date() : null,
      registeredByType: caller.principal.type,
      registeredById: caller.principal.id,
    });
    const tools = discovery.kind === "discovered" ? newToolsOf(row, discovery.tools, new Set()) : [];
    await insertTools(transaction, tools);
    const outbox = outboxTransactionOf(transaction);
    await gatewayOutbox.emitEvent(outbox, {
      type: `${eventPrefix}.server_registered`,
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { serverId },
    });
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: creationUpdatesOf({
        tenantId: caller.tenantId,
        serverId,
        withServer: true,
        toolIds: tools.map((tool) => tool.id),
      }),
      removedToolIds: [],
      serverRemoved: false,
      approvalWithdrawn: false,
    });
    return { row, messageIds };
  }).catch((error: unknown) => {
    throw isUniqueViolation(error, "servers_server_prefix") ? serverPrefixTaken() : error;
  });
  await applyRelationships(context, registered.messageIds);
  return createResourceResult({ status: 201, resource: serverResourceOf(registered.row) });
}
