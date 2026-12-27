import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { templateResourceOf } from "./templateResourceOf.ts";

/**
 * `getTemplate`: one template of the catalog. Needs `mcp-gateway.manage_servers`; an unknown id is `404`.
 *
 * @param context - The request, with the caller whose permission is checked and the loaded catalog.
 * @param templateId - The ID of the template in the catalog.
 * @returns The `200` result with the template's resource, or the `403` or `404` error.
 */
export async function getTemplate(
  context: IRequestContext,
  templateId: string,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.manageServers);
  if (!permitted.isOk) return permitted;
  const template = context.templates.get(templateId);
  if (template === undefined) return err(notFoundError("The template"));
  return ok(createResourceResult({ status: 200, resource: templateResourceOf(template) }));
}
