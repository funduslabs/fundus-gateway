import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withPlatformEventTransaction } from "../../../repositories/withPlatformEventTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import type { IPlatformEvent } from "../interfaces/IPlatformEvent.ts";
import type { ITenantStateChange } from "../interfaces/ITenantStateChange.ts";
import { isDeliveryHandled } from "../repositories/isDeliveryHandled.ts";
import { recordDelivery } from "../repositories/recordDelivery.ts";
import { saveTenantState } from "../repositories/saveTenantState.ts";

/**
 * `platform.tenant.updated` and `platform.product.enabled` or `.disabled`
 * of the gateway: the tenant's background work, its definition checks,
 * follows the state of the tenant and of its gateway, whatever order the
 * events arrive in. While the tenant is not `active` (suspended, marked for
 * deletion or being deleted) or the gateway is disabled for it, the checks
 * pause; once both are active again they resume and are due at once.
 * Nothing is deleted; the platform refuses the tenant's requests meanwhile.
 *
 * @param context - The application context, whose lifecycle pauses and resumes the definition checks.
 * @param input - The platform event and the change of the tenant's state it reports.
 * @returns Nothing once the state is recorded or the delivery was handled before, or the transaction's error.
 */
export async function followTenantState(
  context: IApplicationContext,
  input: { readonly event: IPlatformEvent; readonly change: ITenantStateChange },
): Promise<IResult<void, IRequestError>> {
  const { event, change } = input;
  return withPlatformEventTransaction(context, {
    tenantId: event.tenantId,
    work: async (transaction): Promise<IResult<void, IRequestError>> => {
      if (await isDeliveryHandled(transaction, event.id)) return ok(undefined);
      const { isPaused } = await saveTenantState(transaction, change);
      // Paused again even without a change, for servers registered by a request still running at the change.
      const changed = await context.lifecycle.pauseDefinitionChecks(transaction, { isPaused });
      if (changed > 0) {
        context.logger.info(isPaused ? "background work paused" : "background work resumed", {
          tenantId: event.tenantId,
          definitionChecks: changed,
        });
      }
      await recordDelivery(transaction, { webhookId: event.id, eventType: event.type });
      return ok(undefined);
    },
  });
}
