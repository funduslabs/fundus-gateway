import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import type { ISecretObject } from "@fundusstack/platform-sdk";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * The server as the platform names the consumer of a secret, `mcp_gateway/server:<id>`.
 *
 * @param context - The request, with the caller's tenant.
 * @param serverId - The server's ID.
 * @returns The object of the server's secret bindings.
 */
export function secretObjectOf(context: Pick<IRequestContext, "caller">, serverId: string): ISecretObject {
  return { tenantId: context.caller.tenantId, object: `${SCHEMA_TYPES.server}:${serverId}` };
}
