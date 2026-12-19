import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { updateGatewayZedToken } from "../repositories/updateGatewayZedToken.ts";

/**
 * Stores a ZedToken with the tenant's gateway as the tenant's latest
 * gateway write, in the caller's transaction, so a module
 * stores it together with the token of its own resource.
 */
export function recordGatewayZedToken(
  transaction: ITenantTransaction,
  zedToken: string,
): Promise<IResult<void, RequestError>> {
  return updateGatewayZedToken(transaction, { id: transaction.tenantId, zedToken });
}
