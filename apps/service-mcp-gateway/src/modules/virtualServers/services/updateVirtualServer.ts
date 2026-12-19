import { err, type IResult, ok } from "@fundusstack/core";
import {
  checkDocumentId,
  checkIfMatch,
  computeEtag,
  createResourceResult,
  type OperationResult,
  type RequestError,
} from "@fundusstack/server";
import type { z } from "zod";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { isUniqueViolation } from "../../../repositories/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { exposedNameTaken } from "../errors/exposedNameTaken.ts";
import type { IVirtualServerChanges } from "../interfaces/IVirtualServerChanges.ts";
import { deleteVirtualServerTools } from "../repositories/deleteVirtualServerTools.ts";
import { findVirtualServer } from "../repositories/findVirtualServer.ts";
import { findVirtualServerTools } from "../../../repositories/findVirtualServerTools.ts";
import { insertVirtualServerTools } from "../repositories/insertVirtualServerTools.ts";
import { updateVirtualServerRow } from "../repositories/updateVirtualServerRow.ts";
import type { virtualServersUpdateDocumentSchema } from "../schemas/virtualServersUpdateDocumentSchema.ts";
import { canManageVirtualServers } from "./canManageVirtualServers.ts";
import { toolSelectionOf } from "./toolSelectionOf.ts";
import { virtualServerResourcesOf } from "../../../services/virtualServerResourcesOf.ts";

/**
 * `updateVirtualServer`: changes the name, description or selected tools
 * of a virtual server with `If-Match`; `tools` replaces the selection.
 * Needs `mcp-gateway.manage_servers`; a virtual server that is missing or
 * of another tenant is `404`, and so is every one without the permission.
 * A tool selected already may stay although its server is no longer
 * available; a new one follows the rules of `createVirtualServer`. Emits
 * `mcp-gateway.virtual_server.updated` with the changed attributes, nothing
 * when nothing changed.
 *
 * @param context - The request's context.
 * @param input - The virtual server's ID, the `If-Match` header and the validated request document.
 * @returns The `200` answer with the virtual server's resource, or the `404`, `409`, `412`, `422` or other error.
 */
export async function updateVirtualServer(
  context: IRequestContext,
  input: {
    readonly virtualServerId: string;
    readonly ifMatch: string;
    readonly document: z.output<typeof virtualServersUpdateDocumentSchema>;
  },
): Promise<IResult<OperationResult, RequestError>> {
  const { virtualServerId } = input;
  const sameId = checkDocumentId({ documentId: input.document.data.id, resourceId: virtualServerId });
  if (!sameId.isOk) return sameId;
  const manages = await canManageVirtualServers(context);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(notFoundError("The virtual server"));
  const { attributes } = input.document.data;
  const { caller } = context;
  const resource = await withTenantTransaction(context, async (transaction) => {
    const row = await findVirtualServer(transaction, { virtualServerId, shouldLock: true });
    if (row === undefined) return err(notFoundError("The virtual server"));
    const [current] = await virtualServerResourcesOf(transaction, [row], { shouldLock: true });
    if (current === undefined) return err(notFoundError("The virtual server"));
    const matches = checkIfMatch({ ifMatch: input.ifMatch, currentEtag: computeEtag(current) });
    if (!matches.isOk) return matches;
    const changes: IVirtualServerChanges = {
      ...(attributes.name === undefined || attributes.name === row.name ? {} : { name: attributes.name }),
      ...(attributes.description === undefined || attributes.description === row.description
        ? {}
        : { description: attributes.description }),
    };
    const selected =
      attributes.tools === undefined
        ? ok(undefined)
        : await toolSelectionOf(transaction, {
            stored: await findVirtualServerTools(transaction, [virtualServerId]),
            requested: attributes.tools,
          });
    if (!selected.isOk) return selected;
    const selection = selected.value;
    const toolsChanged =
      selection !== undefined && (selection.added.length > 0 || selection.removedToolIds.length > 0);
    const changedFields = [...Object.keys(changes), ...(toolsChanged ? ["tools"] : [])];
    if (changedFields.length === 0) return ok(current);
    if (selection !== undefined) {
      await deleteVirtualServerTools(transaction, { virtualServerId, toolIds: selection.removedToolIds });
      await insertVirtualServerTools(transaction, { virtualServerId, tools: selection.added });
    }
    const updatedWritten = await updateVirtualServerRow(transaction, { virtualServerId, changes });
    if (!updatedWritten.isOk) return updatedWritten;
    const updated = updatedWritten.value;
    const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: "mcp-gateway.virtual_server.updated",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { virtualServerId, changedFields },
    });
    if (!emitted.isOk) return emitted;
    const [changed] = await virtualServerResourcesOf(transaction, [updated]);
    return changed === undefined ? err(notFoundError("The virtual server")) : ok(changed);
  });
  if (!resource.isOk) {
    return isUniqueViolation(resource.error.cause, "virtual_servers_tool_exposed_name")
      ? err(exposedNameTaken())
      : resource;
  }
  return ok(createResourceResult({ status: 200, resource: resource.value }));
}
