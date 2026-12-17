import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { gatewayNotProvisioned } from "../gatewayNotProvisioned.ts";
import { gatewayExistsFor } from "../repositories/gatewayExistsFor.ts";

/**
 * Fails with `409` `gateway_not_provisioned` unless the transaction's
 * tenant has provisioned its gateway: a server is available only through
 * its link to the gateway object, so nothing is registered
 * before it exists.
 */
export async function requireProvisionedGateway(
  transaction: TenantTransaction,
): Promise<IResult<void, RequestError>> {
  return (await gatewayExistsFor(transaction)) ? ok(undefined) : err(gatewayNotProvisioned());
}
