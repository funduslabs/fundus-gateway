import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { gatewayNotProvisioned } from "../errors/gatewayNotProvisioned.ts";
import { gatewayExistsFor } from "../repositories/gatewayExistsFor.ts";

/**
 * Fails with `409` `gateway_not_provisioned` unless the transaction's
 * tenant has provisioned its gateway: a server is available only through
 * its link to the gateway object, so nothing is registered
 * before it exists.
 *
 * @param transaction - The tenant transaction to read in.
 * @returns Ok when the gateway exists, `gateway_not_provisioned` otherwise.
 */
export async function requireProvisionedGateway(
  transaction: ITenantTransaction,
): Promise<IResult<void, IRequestError>> {
  return (await gatewayExistsFor(transaction)) ? ok(undefined) : err(gatewayNotProvisioned());
}
