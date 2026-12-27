import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IResult } from "@fundusstack/platform-sdk/core";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { recordGatewayZedToken } from "./recordGatewayZedToken.ts";
import { updateServerZedToken } from "../repositories/updateServerZedToken.ts";

/**
 * Stores a ZedToken with a server and with the tenant's gateway as the
 * tenant's latest gateway write, in the caller's
 * transaction, so a module stores it together with its own change. The
 * server row is locked first, like a removal's cascade does.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The server's ID and the ZedToken SpiceDB returned for the write.
 * @returns Ok once both are written, or the error of the gateway's update.
 */
export async function recordServerZedToken(
  transaction: ITenantTransaction,
  input: { readonly serverId: string; readonly zedToken: string },
): Promise<IResult<void, IRequestError>> {
  await updateServerZedToken(transaction, { id: input.serverId, zedToken: input.zedToken });
  return recordGatewayZedToken(transaction, input.zedToken);
}
