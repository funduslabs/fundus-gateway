import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IReidentificationRow } from "../interfaces/IReidentificationRow.ts";
import { reidentificationsDeadline } from "../tables/reidentificationsDeadline.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/**
 * Inserts a `requested` re-identification of the transaction's tenant with its deadline.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The IDs of the request and its approval, the pseudonym, the cited records, the requester and times.
 * @returns The inserted row, or `500` `internal` if the statement returned none.
 */
export async function insertReidentification(
  transaction: ITenantTransaction,
  input: {
    readonly id: string;
    readonly approvalId: string;
    readonly pseudonym: string;
    readonly auditRecordIds: readonly string[];
    readonly requesterId: string;
    readonly createdAt: Date;
    readonly dueAt: Date;
  },
): Promise<IResult<IReidentificationRow, IRequestError>> {
  const { tenantId, database } = transaction;
  const row = rowOf(
    await database
      .insert(reidentificationsRequest)
      .values({
        tenantId,
        id: input.id,
        approvalId: input.approvalId,
        pseudonym: input.pseudonym,
        auditRecordIds: [...input.auditRecordIds],
        requesterId: input.requesterId,
        status: "requested",
        createdAt: input.createdAt,
      })
      .returning(),
    "The re-identification was not inserted.",
  );
  if (!row.isOk) return row;
  await database
    .insert(reidentificationsDeadline)
    .values({ tenantId, reidentificationId: row.value.id, dueAt: input.dueAt, openedAt: input.createdAt });
  return row;
}
