import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { withPlatformEventTransaction } from "../../../shared/database/withPlatformEventTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { pauseDefinitionChecks } from "../../servers/repositories/pauseDefinitionChecks.ts";
import type { PlatformEvent } from "../interfaces/PlatformEvent.ts";
import type { TenantStateChange } from "../interfaces/TenantStateChange.ts";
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
 */
export async function followTenantState(
  context: ApplicationContext,
  input: { readonly event: PlatformEvent; readonly change: TenantStateChange },
): Promise<IResult<void, RequestError>> {
  const { event, change } = input;
  return withPlatformEventTransaction(context, {
    tenantId: event.tenantId,
    work: async (transaction): Promise<IResult<void, RequestError>> => {
      if (await isDeliveryHandled(transaction, event.id)) return ok(undefined);
      const { paused } = await saveTenantState(transaction, change);
      // Paused again even without a change, for servers registered by a request still running at the change.
      const changed = await pauseDefinitionChecks(transaction, { paused });
      if (changed > 0) {
        context.logger.info(paused ? "background work paused" : "background work resumed", {
          tenantId: event.tenantId,
          definitionChecks: changed,
        });
      }
      await recordDelivery(transaction, { webhookId: event.id, eventType: event.type });
      return ok(undefined);
    },
  });
}
