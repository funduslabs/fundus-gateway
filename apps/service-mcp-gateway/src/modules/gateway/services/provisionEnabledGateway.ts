import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { GATEWAY_ACTOR } from "../../../constants/GATEWAY_ACTOR.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { gatewayExistsFor } from "../../../repositories/gatewayExistsFor.ts";
import { isUniqueViolation } from "../../../repositories/isUniqueViolation.ts";
import { withPlatformEventTransaction } from "../../../repositories/withPlatformEventTransaction.ts";
import type { IProvisionedGateway } from "../interfaces/IProvisionedGateway.ts";
import { insertProvisionedGateway } from "./insertProvisionedGateway.ts";

/**
 * `platform.product.enabled` of the gateway: provisions the tenant's gateway,
 * with the gateway itself as the actor, unless it exists already, so the
 * owner of a new installation registers servers after the first sign-in
 * without calling `POST /v1/gateway`. A redelivery, or a concurrent
 * `POST /v1/gateway` that wins the insert, changes nothing. The relationship
 * write is applied right after the commit.
 *
 * @param context - The application context.
 * @param tenantId - The tenant the platform enabled the gateway for, from the verified event.
 * @returns Nothing, or the error of the transaction.
 */
export async function provisionEnabledGateway(
  context: IApplicationContext,
  tenantId: string,
): Promise<IResult<void, IRequestError>> {
  const provisioned = await withPlatformEventTransaction(context, {
    tenantId,
    work: async (transaction): Promise<IResult<IProvisionedGateway | undefined, IRequestError>> =>
      (await gatewayExistsFor(transaction))
        ? ok(undefined)
        : insertProvisionedGateway(transaction, GATEWAY_ACTOR),
  });
  if (!provisioned.isOk) return isUniqueViolation(provisioned.error.cause) ? ok(undefined) : provisioned;
  if (provisioned.value === undefined) return ok(undefined);
  context.logger.info("gateway provisioned", { tenantId });
  const { messageId } = provisioned.value;
  const { isApplied } = await context.outboxDispatcher.applyQueuedRelationships({
    tenantId,
    messageIds: messageId === undefined ? [] : [messageId],
  });
  if (!isApplied) context.logger.warn("gateway relationships left to the outbox dispatcher");
  return ok(undefined);
}
