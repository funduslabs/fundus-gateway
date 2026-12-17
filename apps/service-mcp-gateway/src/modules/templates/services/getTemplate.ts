import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { templateResourceOf } from "../mappers/templateResourceOf.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/** `getTemplate`: one template of the catalog. Needs `mcp-gateway.manage_servers`; an unknown id is `404`. */
export async function getTemplate(context: RequestContext, templateId: string): Promise<OperationResult> {
  valueOf(await requireTenantPermission(context, permissions.manageServers));
  const template = context.templates.get(templateId);
  if (template === undefined) throw fundusErrorOf(notFoundError("The template"));
  return createResourceResult({ status: 200, resource: templateResourceOf(template) });
}
