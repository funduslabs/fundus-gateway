import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { updateGatewayZedToken } from "../repositories/updateGatewayZedToken.ts";

/**
 * Stores a ZedToken with the tenant's gateway as the tenant's latest
 * gateway write, in the caller's transaction, so a module
 * stores it together with the token of its own resource.
 *
 * @param transaction - The tenant transaction to write in.
 * @param zedToken - The ZedToken SpiceDB returned for the write.
 * @returns Ok once written, or the error of the update.
 */
export function recordGatewayZedToken(
  transaction: ITenantTransaction,
  zedToken: string,
): Promise<IResult<void, IRequestError>> {
  return updateGatewayZedToken(transaction, { id: transaction.tenantId, zedToken });
}
