import { isGatewayProvisioned } from "../../gateway/index.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import type { VirtualServerResource } from "../interfaces/VirtualServerResource.ts";
import { findVirtualServerBySlug } from "../repositories/findVirtualServerBySlug.ts";
import { virtualServerSlugSchema } from "../schemas/virtualServerFieldSchemas.ts";
import { virtualServerResourcesOf } from "./virtualServerResourcesOf.ts";

/**
 * The virtual server an MCP request addresses (`/api/mcp-gateway/v1/mcp/{id}`, by its slug), with its
 * tools and their availability, for any caller of the tenant: a virtual
 * server is no access boundary, every item is decided on its own. `undefined` when the slug is malformed or unknown in the
 * caller's tenant, which covers one of another tenant, or when the tenant
 * has not provisioned its gateway, without which nothing can be served.
 */
export async function resolveVirtualServer(
  context: RequestContext,
  slug: string,
): Promise<VirtualServerResource | undefined> {
  if (!virtualServerSlugSchema.safeParse(slug).success) return undefined;
  return withTenantTransactionThrowing(context, async (transaction) => {
    if (!(await isGatewayProvisioned(transaction))) return undefined;
    const row = await findVirtualServerBySlug(transaction, slug);
    return row === undefined ? undefined : (await virtualServerResourcesOf(transaction, [row]))[0];
  });
}
