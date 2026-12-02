import { permissions } from "@funduslabs/mcp-gateway-contracts";
import { createCollectionDocument, type OperationResult } from "@funduslabs/server";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { templateResourceOf } from "../mappers/templateResourceOf.ts";

/**
 * `listTemplates`: the whole catalog, ordered by vendor, name and id.
 * Needs `mcp_gateway.manage_servers` (`403` without it): templates are the
 * same for every tenant and hide nothing (ADR 0010 §4).
 */
export async function listTemplates(context: RequestContext): Promise<OperationResult> {
  await requireTenantPermission(context, permissions.manageServers);
  const templates = [...context.templates.values()].toSorted(
    (left, right) =>
      left.vendor.localeCompare(right.vendor, "en") ||
      left.name.localeCompare(right.name, "en") ||
      left.id.localeCompare(right.id, "en"),
  );
  return {
    status: 200,
    document: createCollectionDocument({
      resources: templates.map(templateResourceOf),
      url: publicUrlOf(context.url),
    }),
  };
}
