import { ok } from "@fundusstack/platform-sdk/core";
import { PURGE_BATCH_SIZE } from "../../../constants/PURGE_BATCH_SIZE.ts";
import type { IModuleLifecycleSteps } from "../../../interfaces/IModuleLifecycleSteps.ts";
import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import { deleteTour } from "../repositories/deleteTour.ts";
import { toursTour } from "../tables/toursTour.ts";

/** What the guided tour contributes to the lifecycle (`lifecycleOrder`): how far people got goes with them and with the tenant. */
export const tourLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) =>
    ok(await deleteTenantRowsOf(transaction, { tables: [toursTour], limit: PURGE_BATCH_SIZE })),
  personErasure: {
    deleteTour: async (_context, transaction, person) => {
      await deleteTour(transaction, person.userId);
      return ok({ counts: {}, messageIds: [] });
    },
  },
};
