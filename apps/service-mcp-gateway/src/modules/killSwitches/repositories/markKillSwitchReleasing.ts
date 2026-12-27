import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { killSwitchesSwitch } from "../../../tables/killSwitchesSwitch.ts";

/**
 * Marks a kill switch of the transaction's tenant as `releasing`, by whom and why, and returns it.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The kill switch's ID, the reason for the release and the subject type and ID of who releases it.
 * @returns The updated row, or `internal` if the tenant has no such kill switch.
 */
export async function markKillSwitchReleasing(
  transaction: ITenantTransaction,
  input: {
    readonly killSwitchId: string;
    readonly reason: string;
    readonly releasedByType: string;
    readonly releasedById: string;
  },
): Promise<IResult<IKillSwitchRow, IRequestError>> {
  return rowOf(
    await transaction.database
      .update(killSwitchesSwitch)
      .set({
        releaseReason: input.reason,
        releasedByType: input.releasedByType,
        releasedById: input.releasedById,
        releasedAt: new Date(),
      })
      .where(
        and(
          eq(killSwitchesSwitch.tenantId, transaction.tenantId),
          eq(killSwitchesSwitch.id, input.killSwitchId),
        ),
      )
      .returning(),
    "The kill switch was not marked as releasing.",
  );
}
