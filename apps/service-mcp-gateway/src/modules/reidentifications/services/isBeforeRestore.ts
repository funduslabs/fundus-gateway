import type { IGatewayConfig } from "../../../interfaces/IGatewayConfig.ts";
import type { IReidentificationRow } from "../interfaces/IReidentificationRow.ts";

/**
 * Whether a re-identification was requested before the database restore
 * the operator recorded in `audit.reidentification.restoredAt`: the backup may lack its decision or its
 * reveal, so it is closed as `restored` instead of being decided or revealed.
 *
 * @param config - The gateway's configuration, with the recorded restore time, if any.
 * @param reidentification - The re-identification, of which only its creation time counts.
 * @returns True if a restore time is recorded and the re-identification was created before it.
 */
export function isBeforeRestore(
  config: Pick<IGatewayConfig, "audit">,
  reidentification: Pick<IReidentificationRow, "createdAt">,
): boolean {
  const { restoredAt } = config.audit.reidentification;
  return restoredAt !== undefined && reidentification.createdAt.getTime() < restoredAt.getTime();
}
