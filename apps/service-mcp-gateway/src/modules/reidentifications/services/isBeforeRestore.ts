import type { GatewayConfig } from "../../../config/interfaces/GatewayConfig.ts";
import type { ReidentificationRow } from "../interfaces/ReidentificationRow.ts";

/**
 * Whether a re-identification was requested before the database restore
 * the operator recorded in `audit.reidentification.restoredAt`
 * (ADR 0003 §3.4, ADR 0027 §6): the backup may lack its decision or its
 * reveal, so it is closed as `restored` instead of being decided or revealed.
 */
export function isBeforeRestore(
  config: Pick<GatewayConfig, "audit">,
  reidentification: Pick<ReidentificationRow, "createdAt">,
): boolean {
  const { restoredAt } = config.audit.reidentification;
  return restoredAt !== undefined && reidentification.createdAt.getTime() < restoredAt.getTime();
}
