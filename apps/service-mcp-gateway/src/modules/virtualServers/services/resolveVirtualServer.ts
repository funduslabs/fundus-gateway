import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { isGatewayProvisioned } from "../../gateway/services/isGatewayProvisioned.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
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
): Promise<IResult<VirtualServerResource | undefined, RequestError>> {
  if (!virtualServerSlugSchema.safeParse(slug).success) return ok(undefined);
  return withTenantTransaction(
    context,
    async (transaction): Promise<IResult<VirtualServerResource | undefined, never>> => {
      if (!(await isGatewayProvisioned(transaction))) return ok(undefined);
      const row = await findVirtualServerBySlug(transaction, slug);
      return ok(row === undefined ? undefined : (await virtualServerResourcesOf(transaction, [row]))[0]);
    },
  );
}
