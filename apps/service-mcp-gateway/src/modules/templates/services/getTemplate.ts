import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { templateResourceOf } from "../mappers/templateResourceOf.ts";

/** `getTemplate`: one template of the catalog. Needs `mcp-gateway.manage_servers`; an unknown id is `404`. */
export async function getTemplate(
  context: RequestContext,
  templateId: string,
): Promise<IResult<OperationResult, RequestError>> {
  const permitted = await requireTenantPermission(context, permissions.manageServers);
  if (!permitted.isOk) return permitted;
  const template = context.templates.get(templateId);
  if (template === undefined) return err(notFoundError("The template"));
  return ok(createResourceResult({ status: 200, resource: templateResourceOf(template) }));
}
