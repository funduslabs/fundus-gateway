import {
  checkDocumentId,
  checkIfMatch,
  computeEtag,
  createResourceResult,
  type OperationResult,
} from "@fundusstack/server";
import type { z } from "zod";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { isUniqueViolation } from "../../../shared/database/isUniqueViolation.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { exposedNameTaken } from "../exposedNameTaken.ts";
import type { VirtualServerChanges } from "../interfaces/VirtualServerChanges.ts";
import { deleteVirtualServerTools } from "../repositories/deleteVirtualServerTools.ts";
import { findVirtualServer } from "../repositories/findVirtualServer.ts";
import { findVirtualServerTools } from "../repositories/findVirtualServerTools.ts";
import { insertVirtualServerTools } from "../repositories/insertVirtualServerTools.ts";
import { updateVirtualServerRow } from "../repositories/updateVirtualServerRow.ts";
import type { virtualServersUpdateDocumentSchema } from "../schemas/virtualServersUpdateDocumentSchema.ts";
import { canManageVirtualServers } from "./canManageVirtualServers.ts";
import { toolSelectionOf } from "./toolSelectionOf.ts";
import { virtualServerResourcesOf } from "./virtualServerResourcesOf.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * `updateVirtualServer`: changes the name, description or selected tools
 * of a virtual server with `If-Match`; `tools` replaces the selection.
 * Needs `mcp-gateway.manage_servers`; a virtual server that is missing or
 * of another tenant is `404`, and so is every one without the permission.
 * A tool selected already may stay although its server is no longer
 * available; a new one follows the rules of `createVirtualServer`. Emits
 * `mcp-gateway.virtual_server.updated` with the changed attributes, nothing
 * when nothing changed.
 */
export async function updateVirtualServer(
  context: RequestContext,
  input: {
    readonly virtualServerId: string;
    readonly ifMatch: string;
    readonly document: z.output<typeof virtualServersUpdateDocumentSchema>;
  },
): Promise<OperationResult> {
  const { virtualServerId } = input;
  orHttpError(checkDocumentId({ documentId: input.document.data.id, resourceId: virtualServerId }));
  if (!(await canManageVirtualServers(context))) throw fundusErrorOf(notFoundError("The virtual server"));
  const { attributes } = input.document.data;
  const { caller } = context;
  const resource = await withTenantTransactionThrowing(context, async (transaction) => {
    const row = await findVirtualServer(transaction, { virtualServerId, lock: true });
    if (row === undefined) return undefined;
    const [current] = await virtualServerResourcesOf(transaction, [row], { lock: true });
    if (current === undefined) return undefined;
    orHttpError(checkIfMatch({ ifMatch: input.ifMatch, currentEtag: computeEtag(current) }));
    const changes: VirtualServerChanges = {
      ...(attributes.name === undefined || attributes.name === row.name ? {} : { name: attributes.name }),
      ...(attributes.description === undefined || attributes.description === row.description
        ? {}
        : { description: attributes.description }),
    };
    const selection =
      attributes.tools === undefined
        ? undefined
        : await toolSelectionOf(transaction, {
            stored: await findVirtualServerTools(transaction, [virtualServerId]),
            requested: attributes.tools,
          });
    const toolsChanged =
      selection !== undefined && (selection.added.length > 0 || selection.removedToolIds.length > 0);
    const changedFields = [...Object.keys(changes), ...(toolsChanged ? ["tools"] : [])];
    if (changedFields.length === 0) return current;
    if (selection !== undefined) {
      await deleteVirtualServerTools(transaction, { virtualServerId, toolIds: selection.removedToolIds });
      await insertVirtualServerTools(transaction, { virtualServerId, tools: selection.added });
    }
    const updated = await updateVirtualServerRow(transaction, { virtualServerId, changes });
    await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: "mcp-gateway.virtual_server.updated",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { virtualServerId, changedFields },
    });
    return (await virtualServerResourcesOf(transaction, [updated]))[0];
  }).catch((error: unknown) => {
    throw isUniqueViolation(error, "virtual_servers_tool_exposed_name") ? exposedNameTaken() : error;
  });
  if (resource === undefined) throw fundusErrorOf(notFoundError("The virtual server"));
  return createResourceResult({ status: 200, resource });
}
