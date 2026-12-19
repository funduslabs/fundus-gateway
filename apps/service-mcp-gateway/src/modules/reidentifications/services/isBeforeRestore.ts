import type { IGatewayConfig } from "../../../interfaces/IGatewayConfig.ts";
import type { IReidentificationRow } from "../interfaces/IReidentificationRow.ts";

/**
 * Whether a re-identification was requested before the database restore
 * the operator recorded in `audit.reidentification.restoredAt`: the backup may lack its decision or its
 * reveal, so it is closed as `restored` instead of being decided or revealed.
 */
export function isBeforeRestore(
  config: Pick<IGatewayConfig, "audit">,
  reidentification: Pick<IReidentificationRow, "createdAt">,
): boolean {
  const { restoredAt } = config.audit.reidentification;
  return restoredAt !== undefined && reidentification.createdAt.getTime() < restoredAt.getTime();
}
