import type { IRequestError } from "@fundusstack/server-sdk/http";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IUpdateGatewayZedTokenArgs } from "../interfaces/IUpdateGatewayZedTokenArgs.ts";
import { gatewayTenant } from "../tables/gatewayTenant.ts";

/**
 * Stores the ZedToken of the gateway object's last relationship write with
 * the tenant's gateway. Fails when the tenant has no gateway, so the
 * dispatcher records a failure instead of losing the token.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The gateway's ID and the ZedToken to store.
 * @returns Nothing once stored, or `internal` when the tenant has no such gateway.
 */
export async function updateGatewayZedToken(
  transaction: ITenantTransaction,
  input: IUpdateGatewayZedTokenArgs,
): Promise<IResult<void, IRequestError>> {
  const updated = await transaction.database
    .update(gatewayTenant)
    .set({ zedToken: input.zedToken, updatedAt: sql`now()` })
    .where(and(eq(gatewayTenant.tenantId, transaction.tenantId), eq(gatewayTenant.id, input.id)))
    .returning({ id: gatewayTenant.id });
  if (updated.length === 1) return ok(undefined);
  return err({
    code: "internal",
    detail: "The request could not be completed.",
    cause: new Error(`The gateway ${input.id} does not exist; its ZedToken was not stored.`),
  });
}
