import { eventPrefix } from "@fundusstack/mcp-gateway-contracts";
import { withPlatformEventTransaction } from "../../../shared/database/withPlatformEventTransaction.ts";
import { gatewayActor } from "../../../shared/gatewayActor.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { pauseDefinitionChecks } from "../../servers/index.ts";
import type { PlatformEvent } from "../interfaces/PlatformEvent.ts";
import { findLicenseAccess } from "../repositories/findLicenseAccess.ts";
import { isDeliveryHandled } from "../repositories/isDeliveryHandled.ts";
import { lockLicenseFollowing } from "../repositories/lockLicenseFollowing.ts";
import { recordDelivery } from "../repositories/recordDelivery.ts";
import { saveLicenseAccess } from "../repositories/saveLicenseAccess.ts";
import { readTenantLicense } from "./readTenantLicense.ts";

/**
 * `license.expired` and every other `license.*` of the gateway's license: the tenant's background work follows whether the license,
 * as the platform reports it now, gives access, whatever order the events
 * arrive in: the events of a tenant are handled one at a time, each reading
 * the license under that lock. Without access the tenant's definition checks pause
 * (`mcp_gateway.background_work_paused`); with access again they resume and
 * are due at once (`mcp_gateway.background_work_resumed`). Nothing is
 * deleted; the platform refuses the tenant's requests meanwhile.
 */
export async function followLicense(
  context: ApplicationContext,
  input: { readonly event: PlatformEvent },
): Promise<void> {
  const { event } = input;
  await withPlatformEventTransaction(context, {
    tenantId: event.tenantId,
    work: async (transaction) => {
      if (await isDeliveryHandled(transaction, event.id)) return;
      // Read under the tenant's lock, so a later event's reading is also the one written last.
      await lockLicenseFollowing(transaction);
      const license = await readTenantLicense(context, event.tenantId);
      if (license === undefined) return;
      const hadAccess = await findLicenseAccess(transaction);
      // Paused again even without a change, for servers registered by a request still running at the expiry.
      if (!license.access) await pauseDefinitionChecks(transaction, { paused: true });
      if (hadAccess !== license.access) {
        if (license.access) await pauseDefinitionChecks(transaction, { paused: false });
        await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
          type: `${eventPrefix}.${license.access ? "background_work_resumed" : "background_work_paused"}`,
          actor: gatewayActor,
          data: {},
        });
        if (license.access) context.logger.info("background work resumed", { tenantId: event.tenantId });
        else context.logger.info("background work paused", { tenantId: event.tenantId });
      }
      await saveLicenseAccess(transaction, license.access);
      await recordDelivery(transaction, { webhookId: event.id, eventType: event.type });
    },
  });
}
