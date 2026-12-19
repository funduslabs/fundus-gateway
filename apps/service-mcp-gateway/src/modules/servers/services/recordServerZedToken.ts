import type { RequestError } from "@fundusstack/server";
import type { IResult } from "@fundusstack/core";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { recordGatewayZedToken } from "../../gateway/services/recordGatewayZedToken.ts";
import { updateServerZedToken } from "../repositories/updateServerZedToken.ts";

/**
 * Stores a ZedToken with a server and with the tenant's gateway as the
 * tenant's latest gateway write, in the caller's
 * transaction, so a module stores it together with its own change. The
 * server row is locked first, like a removal's cascade does.
 */
export async function recordServerZedToken(
  transaction: TenantTransaction,
  input: { readonly serverId: string; readonly zedToken: string },
): Promise<IResult<void, RequestError>> {
  await updateServerZedToken(transaction, { id: input.serverId, zedToken: input.zedToken });
  return recordGatewayZedToken(transaction, input.zedToken);
}
