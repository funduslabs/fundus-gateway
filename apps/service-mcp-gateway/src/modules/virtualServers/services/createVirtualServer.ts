import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { isUniqueViolation } from "../../../repositories/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";
import type { IVirtualServerResource } from "../../../interfaces/IVirtualServerResource.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { exposedNameTaken } from "../errors/exposedNameTaken.ts";
import { insertVirtualServer } from "../repositories/insertVirtualServer.ts";
import { insertVirtualServerTools } from "../repositories/insertVirtualServerTools.ts";
import { slugInUse } from "../repositories/slugInUse.ts";
import type { virtualServersCreateDocumentSchema } from "../schemas/virtualServersCreateDocumentSchema.ts";
import { virtualServerSlugTaken } from "../errors/virtualServerSlugTaken.ts";
import { toolSelectionOf } from "./toolSelectionOf.ts";
import { virtualServerResourcesOf } from "../../../services/virtualServerResourcesOf.ts";
import { createUuidV7 } from "../../../services/createUuidV7.ts";

/**
 * The error of a failed creation: a slug or an exposed name another request took meanwhile is its `409`.
 *
 * @param error - The error of the transaction.
 * @returns `virtual_server_slug_taken`, `exposed_name_taken` or the error itself.
 */
function creationErrorOf(error: IRequestError): IRequestError {
  if (isUniqueViolation(error.cause, "virtual_servers_server_slug")) return virtualServerSlugTaken();
  return isUniqueViolation(error.cause, "virtual_servers_tool_exposed_name") ? exposedNameTaken() : error;
}

/**
 * The resource of the new virtual server, read back in the transaction.
 *
 * @param transaction - The tenant transaction.
 * @param row - The new virtual server's row.
 * @returns The resource, or `internal` when it was not read back.
 */
async function readBack(
  transaction: ITenantTransaction,
  row: IVirtualServerRow,
): Promise<IResult<IVirtualServerResource, IRequestError>> {
  const [resource] = await virtualServerResourcesOf(transaction, [row]);
  if (resource !== undefined) return ok(resource);
  return err({
    code: "internal",
    detail: "The request could not be completed.",
    cause: new Error("The virtual server was not read back."),
  });
}

/**
 * `createVirtualServer`: bundles tools of approved servers under one MCP
 * URL. Needs `mcp-gateway.manage_servers` (`403` without it: the operation
 * hides nothing); the slug is unique per tenant (`409`
 * `virtual_server_slug_taken`), and every tool must be a tool of the
 * tenant whose server is approved (`422` `tool_not_selectable`). The
 * virtual server, its tools and `mcp-gateway.virtual_server.created` are
 * written in one tenant transaction, the virtual server before its tools
 * are checked, so a refused tool rolls it back; it is no SpiceDB object,
 * so nothing is written there.
 *
 * @param context - The request's context.
 * @param document - The validated request document: name, slug, description and the tools to select.
 * @returns The `201` answer with the virtual server's resource, or the `403`, `409`, `422` or other request error.
 */
export async function createVirtualServer(
  context: IRequestContext,
  document: z.output<typeof virtualServersCreateDocumentSchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.manageServers);
  if (!permitted.isOk) return permitted;
  const { attributes } = document.data;
  const { caller } = context;
  const created = await withTenantTransaction(context, async (transaction) => {
    if (await slugInUse(transaction, attributes.slug)) return err(virtualServerSlugTaken());
    const rowWritten = await insertVirtualServer(transaction, {
      id: createUuidV7(),
      name: attributes.name,
      slug: attributes.slug,
      description: attributes.description,
    });
    if (!rowWritten.isOk) return rowWritten;
    const row = rowWritten.value;
    const selection = await toolSelectionOf(transaction, { stored: [], requested: attributes.tools });
    if (!selection.isOk) return selection;
    await insertVirtualServerTools(transaction, { virtualServerId: row.id, tools: selection.value.added });
    const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: "mcp-gateway.virtual_server.created",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { virtualServerId: row.id },
    });
    if (!emitted.isOk) return emitted;
    return readBack(transaction, row);
  });
  if (!created.isOk) return err(creationErrorOf(created.error));
  return ok(createResourceResult({ status: 201, resource: created.value }));
}
