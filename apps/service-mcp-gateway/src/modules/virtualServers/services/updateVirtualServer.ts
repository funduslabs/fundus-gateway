import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  checkDocumentId,
  checkIfMatch,
  computeEtag,
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { isUniqueViolation } from "../../../repositories/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";
import type { IVirtualServerResource } from "../../../interfaces/IVirtualServerResource.ts";
import type { IToolSelection } from "../interfaces/IToolSelection.ts";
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
 * The changed name and description: those sent that differ from the row.
 *
 * @param attributes - The attributes of the request document.
 * @param row - The virtual server as stored.
 * @returns The changes, empty when nothing changed.
 */
function changesOf(
  attributes: z.output<typeof virtualServersUpdateDocumentSchema>["data"]["attributes"],
  row: IVirtualServerRow,
): IVirtualServerChanges {
  return {
    ...(attributes.name === undefined || attributes.name === row.name ? {} : { name: attributes.name }),
    ...(attributes.description === undefined || attributes.description === row.description
      ? {}
      : { description: attributes.description }),
  };
}

/**
 * Locks the virtual server and checks `If-Match` against its current resource.
 *
 * @param transaction - The tenant transaction.
 * @param input - The virtual server's ID and the `If-Match` header.
 * @returns The row and the current resource, or the `404` or `412`.
 */
async function lockCurrent(
  transaction: ITenantTransaction,
  input: { readonly virtualServerId: string; readonly ifMatch: string },
): Promise<
  IResult<{ readonly row: IVirtualServerRow; readonly current: IVirtualServerResource }, IRequestError>
> {
  const row = await findVirtualServer(transaction, {
    virtualServerId: input.virtualServerId,
    shouldLock: true,
  });
  if (row === undefined) return err(notFoundError("The virtual server"));
  const [current] = await virtualServerResourcesOf(transaction, [row], { shouldLock: true });
  if (current === undefined) return err(notFoundError("The virtual server"));
  const matches = checkIfMatch({ ifMatch: input.ifMatch, currentEtag: computeEtag(current) });
  if (!matches.isOk) return matches;
  return ok({ row, current });
}

/**
 * The new selection of tools, when `tools` was sent.
 *
 * @param transaction - The tenant transaction.
 * @param virtualServerId - The virtual server's ID.
 * @param tools - The requested tools, if sent.
 * @returns The selection, `undefined` when `tools` was not sent, or the `409` or `422`.
 */
async function selectionOf(
  transaction: ITenantTransaction,
  virtualServerId: string,
  tools: readonly { readonly toolId: string }[] | undefined,
): Promise<IResult<IToolSelection | undefined, IRequestError>> {
  if (tools === undefined) return ok(undefined);
  return toolSelectionOf(transaction, {
    stored: await findVirtualServerTools(transaction, [virtualServerId]),
    requested: tools,
  });
}

/**
 * Writes the changes and the selection and emits `mcp-gateway.virtual_server.updated`.
 *
 * @param context - The request's context, with the caller.
 * @param transaction - The tenant transaction.
 * @param input - The virtual server's ID, the changes, the selection and the changed fields.
 * @returns The updated resource, or the error of the update or the event.
 */
async function writeChanges(
  context: IRequestContext,
  transaction: ITenantTransaction,
  input: {
    readonly virtualServerId: string;
    readonly changes: IVirtualServerChanges;
    readonly selection: IToolSelection | undefined;
    readonly changedFields: readonly string[];
  },
): Promise<IResult<IVirtualServerResource, IRequestError>> {
  const { virtualServerId, changes, selection } = input;
  const { caller } = context;
  if (selection !== undefined) {
    await deleteVirtualServerTools(transaction, { virtualServerId, toolIds: selection.removedToolIds });
    await insertVirtualServerTools(transaction, { virtualServerId, tools: selection.added });
  }
  const updatedWritten = await updateVirtualServerRow(transaction, { virtualServerId, changes });
  if (!updatedWritten.isOk) return updatedWritten;
  const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
    type: "mcp-gateway.virtual_server.updated",
    actor: { type: caller.principal.type, id: caller.principal.id },
    data: { virtualServerId, changedFields: [...input.changedFields] },
  });
  if (!emitted.isOk) return emitted;
  const [changed] = await virtualServerResourcesOf(transaction, [updatedWritten.value]);
  return changed === undefined ? err(notFoundError("The virtual server")) : ok(changed);
}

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
): Promise<IResult<IOperationResult, IRequestError>> {
  const { virtualServerId } = input;
  const sameId = checkDocumentId({ documentId: input.document.data.id, resourceId: virtualServerId });
  if (!sameId.isOk) return sameId;
  const manages = await canManageVirtualServers(context);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(notFoundError("The virtual server"));
  const { attributes } = input.document.data;
  const resource = await withTenantTransaction(context, async (transaction) => {
    const locked = await lockCurrent(transaction, { virtualServerId, ifMatch: input.ifMatch });
    if (!locked.isOk) return locked;
    const { row, current } = locked.value;
    const changes = changesOf(attributes, row);
    const selected = await selectionOf(transaction, virtualServerId, attributes.tools);
    if (!selected.isOk) return selected;
    const selection = selected.value;
    const toolsChanged =
      selection !== undefined && (selection.added.length > 0 || selection.removedToolIds.length > 0);
    const changedFields = [...Object.keys(changes), ...(toolsChanged ? ["tools"] : [])];
    if (changedFields.length === 0) return ok(current);
    return writeChanges(context, transaction, { virtualServerId, changes, selection, changedFields });
  });
  if (!resource.isOk) {
    return isUniqueViolation(resource.error.cause, "virtual_servers_tool_exposed_name")
      ? err(exposedNameTaken())
      : resource;
  }
  return ok(createResourceResult({ status: 200, resource: resource.value }));
}
