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
import { exposedNameTaken } from "../exposedNameTaken.ts";
import { insertVirtualServer } from "../repositories/insertVirtualServer.ts";
import { insertVirtualServerTools } from "../repositories/insertVirtualServerTools.ts";
import { slugInUse } from "../repositories/slugInUse.ts";
import type { virtualServersCreateDocumentSchema } from "../schemas/virtualServersCreateDocumentSchema.ts";
import { virtualServerSlugTaken } from "../virtualServerSlugTaken.ts";
import { toolSelectionOf } from "./toolSelectionOf.ts";
import { virtualServerResourcesOf } from "./virtualServerResourcesOf.ts";

/**
 * `createVirtualServer`: bundles tools of approved servers under one MCP
 * URL. Needs `mcp_gateway.manage_servers` (`403` without it: the operation
 * hides nothing); the slug is unique per tenant (`409`
 * `virtual_server_slug_taken`), and every tool must be a tool of the
 * tenant whose server is approved (`422` `tool_not_selectable`). The
 * virtual server, its tools and `mcp_gateway.virtual_server_created` are
 * written in one tenant transaction; it is no SpiceDB object (ADR 0001 §4),
 * so nothing is written there.
 */
export async function createVirtualServer(
  context: RequestContext,
  document: z.output<typeof virtualServersCreateDocumentSchema>,
): Promise<OperationResult> {
  await requireTenantPermission(context, permissions.manageServers);
  const { attributes } = document.data;
  const { caller } = context;
  const resource = await withTenantTransaction(context, async (transaction) => {
    if (await slugInUse(transaction, attributes.slug)) throw virtualServerSlugTaken();
    const selection = await toolSelectionOf(transaction, { stored: [], requested: attributes.tools });
    const row = await insertVirtualServer(transaction, {
      id: createId(idPrefixes.virtualServer),
      name: attributes.name,
      slug: attributes.slug,
      description: attributes.description,
    });
    await insertVirtualServerTools(transaction, { virtualServerId: row.id, tools: selection.added });
    await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: `${eventPrefix}.virtual_server_created`,
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { virtualServerId: row.id },
    });
    const [created] = await virtualServerResourcesOf(transaction, [row]);
    if (created === undefined) throw new Error("The virtual server was not read back.");
    return created;
  }).catch((error: unknown) => {
    if (isUniqueViolation(error, "virtual_servers_server_slug")) throw virtualServerSlugTaken();
    throw isUniqueViolation(error, "virtual_servers_tool_exposed_name") ? exposedNameTaken() : error;
  });
  return createResourceResult({ status: 201, resource });
}
