import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { isGatewayProvisioned } from "./isGatewayProvisioned.ts";
import { withTenantTransaction } from "../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import type { IVirtualServerResource } from "../interfaces/IVirtualServerResource.ts";
import { findVirtualServerBySlug } from "../repositories/findVirtualServerBySlug.ts";
import { virtualServerSlugSchema } from "../schemas/virtualServerSlugSchema.ts";
import { virtualServerResourcesOf } from "./virtualServerResourcesOf.ts";

/**
 * The virtual server an MCP request addresses (`/api/mcp-gateway/v1/mcp/{id}`, by its slug), with its
 * tools and their availability, for any caller of the tenant: a virtual
 * server is no access boundary, every item is decided on its own. `undefined` when the slug is malformed or unknown in the
 * caller's tenant, which covers one of another tenant, or when the tenant
 * has not provisioned its gateway, without which nothing can be served.
 *
 * @param context - The request context of the MCP request.
 * @param slug - The virtual server's slug from the path.
 * @returns The virtual server, `undefined` when there is none to serve, or the error of the transaction.
 */
export async function resolveVirtualServer(
  context: IRequestContext,
  slug: string,
): Promise<IResult<IVirtualServerResource | undefined, IRequestError>> {
  if (!virtualServerSlugSchema.safeParse(slug).success) return ok(undefined);
  return withTenantTransaction(
    context,
    async (transaction): Promise<IResult<IVirtualServerResource | undefined, never>> => {
      if (!(await isGatewayProvisioned(transaction))) return ok(undefined);
      const row = await findVirtualServerBySlug(transaction, slug);
      return ok(row === undefined ? undefined : (await virtualServerResourcesOf(transaction, [row]))[0]);
    },
  );
}
